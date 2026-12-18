// Deterministic workflow model checks. The same predicate supplies the repair prompt's
// candidates, so no recommendation can bypass a role, region, lifecycle or tool constraint.
import type { ModelEntry, ModelTable } from './models.ts';
import { selectableModel } from './models.ts';
import type { Warning, WorkflowNode, WorkflowSettings, WorkflowTask } from './types.ts';

const preferredTier: Partial<Record<WorkflowTask, ModelEntry['tier']>> = {
  classify: 'small', extract: 'small', summarise: 'small', translate: 'small',
  generate: 'mid', see: 'mid', plan: 'large',
};

// Roles distinguish jobs with the same serialized modality (e.g. retrieval and drafting).
// OCR may consume an image. Do not require text input for every text-producing task.
function matchesTask(model: ModelEntry, task: WorkflowTask): boolean {
  if (!model.roles.includes(task)) return false;
  switch (task) {
    case 'transcribe': return model.in.includes('audio') && model.out.includes('text');
    case 'see': return (model.in.includes('image') || model.in.includes('video')) && model.out.includes('text');
    case 'speak': return model.in.includes('text') && model.out.includes('audio');
    case 'create': return model.out.includes('image') || model.out.includes('video');
    case 'extract': return model.in.length > 0 && model.out.includes('text');
    case 'approve': case 'review': case 'takeover': return false;
    default: return model.in.includes('text') && model.out.includes('text');
  }
}

/** Every returned choice has documented support. Preserve a known image/video distinction
 * for creation tasks. Stable catalog order breaks ties within the prompt's preferred tier. */
function alternatives(
  step: WorkflowNode, models: ModelTable, region: string, tools: string[], current?: ModelEntry,
): string {
  const task = step.task;
  if (!task && step.kind !== 'agent') return 'Specify the model task and choose a compatible model.';
  const tier = (task && preferredTier[task]) ?? (step.kind === 'agent' ? 'mid' : undefined);
  const media = task === 'create' && current?.out.find(m => m === 'image' || m === 'video');
  const choices = models.models.filter(m =>
    selectableModel(m) && m.regions.includes(region) && (!task || matchesTask(m, task)) &&
    (!media || m.out.includes(media)) && (step.kind !== 'agent' || m.functions === true) &&
    tools.every(id => m.tools?.includes(id)));
  choices.sort((a, b) => Number(b.tier === tier) - Number(a.tier === tier));
  return choices.length ? 'Compatible choices: ' + choices.slice(0, 3).map(m => m.id).join(', ') + '.'
    : 'No verified match. Report a gap or revise the step without relaxing the requirements.';
}

export function checkWorkflowModel(
  step: WorkflowNode, nodes: WorkflowNode[], models: ModelTable, settings: WorkflowSettings, saved?: WorkflowNode,
): Warning[] {
  const warnings: Warning[] = [];
  const { id, kind, ai, task } = step;
  const add = (msg: string, severity: Warning['severity'] = 'error', code: Warning['code'] = 'wf-ai-mismatch') => {
    warnings.push({ code, ids: [id], msg: `'${step.label}' (${id}): ${msg}`, severity, repaired: false });
  };
  if (step.tool && kind !== 'tool') add('Declare the built-in tool on a separate tool step and attach it to its model with on.');
  if (kind !== 'ai' && kind !== 'agent' && kind !== 'knowledge') {
    if (ai) add('Move this model call to a separate ai, agent or knowledge step.');
    return warnings;
  }
  // A knowledge step can represent an existing store, without an embedding or rerank model.
  if (kind === 'knowledge' && !ai) return warnings;
  if (kind === 'knowledge' && task && task !== 'retrieve' && task !== 'rerank') {
    add('Use retrieve or rerank on a model-backed knowledge step. Put other model calls on their own ai step.');
    return warnings;
  }
  if (task === 'approve' || task === 'review' || task === 'takeover') {
    add(`Use a human step for ${task}. Model-based checking is a separate check task.`);
    return warnings;
  }
  const model = ai ? models.model(ai) : undefined;
  const region = settings.region ?? 'ap-southeast-1';
  const tools = nodes.flatMap(n => n.on === id && n.kind === 'tool' && n.tool ? [n.tool] : []);
  const suggest = () => alternatives(step, models, region, tools, model);
  if (!model) {
    add('Choose a model from the model table. ' + suggest(), 'error', 'wf-ai-missing');
    return warnings;
  }
  if (!selectableModel(model)) {
    const retained = saved?.ai === model.id && saved.kind === kind && saved.task === task && saved.on === step.on;
    add(`${model.id} is ${model.status}. ` + (retained ? 'Review this saved choice before reuse.' : 'Choose a current model.'),
      retained ? 'warn' : 'error');
  }
  if (!model.regions.includes(region)) add(`${model.id} is unavailable in ${region}.`, 'error', 'wf-ai-region');
  if (task && !matchesTask(model, task)) add(`${model.id} does not match the role or modalities for ${task}.`);
  if (!task && kind === 'knowledge' && !matchesTask(model, 'retrieve') && !matchesTask(model, 'rerank')) {
    add('Choose a retrieval or reranking model and specify the task.');
  }
  if (kind === 'agent' && model.functions !== true) {
    if (model.functions === null) add(`Function calling for ${model.id} is not established; confirm before relying on it.`, 'info');
    else add(`${model.id} does not support function calling. Choose another agent model.`);
  }
  for (const tool of new Set(tools)) {
    if (model.tools === null) add(`Built-in tool support for ${model.id} is not established; confirm ${tool} before relying on it.`, 'info');
    else if (!model.tools.includes(tool)) add(`${model.id} does not support ${tool}. Choose a compatible model or a separate adapter.`);
  }
  // Only suggest a replacement on a failed check. Never silently overwrite a chosen or saved model.
  const error = warnings.find(w => w.severity === 'error');
  if (error && !step.tool) error.msg += ' ' + suggest();
  return warnings;
}
