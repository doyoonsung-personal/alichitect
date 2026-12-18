// Curated design analogies, informed by the workflow fixtures and the starter briefs.
// Keep this module deterministic and browser-safe. Only trusted catalog prose is sent to the model.
import library from '../catalog/workflow-references.json' with { type: 'json' };
import { isLang, LANGUAGE_NAMES, type Lang } from './languages.ts';

type Reference = Pick<typeof library[number], 'id' | 'title' | 'flow' | 'control' | 'measure'>;

function normalize(text: string): string {
  return text.normalize('NFKC').toLowerCase()
    .replace(/[\u200b-\u200f\ufeff]/gu, '')
    .replace(/e[- ]mail/gu, 'email')
    // Fold Latin accents while retaining vowels and other marks on Indic writing.
    .replace(/\p{Script=Latin}/gu, ch => ch.normalize('NFD').replace(/\p{M}/gu, ''))
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
}

// Aliases are split on |. A trailing * matches an inflected word or compound.
// CJK text can have no whitespace and Korean nouns often have attached particles.
function aliases(terms: string) {
  return [...new Set(terms.split('|'))].map(raw => {
    const term = normalize(raw);
    if (!term) throw new Error('Empty workflow reference alias');
    const unspaced = /[\p{Script=Han}\p{Script=Hangul}\p{Script=Katakana}\p{Script=Hiragana}]/u.test(term);
    return { term, left: !unspaced, right: !unspaced && !raw.endsWith('*') };
  }).sort((a, b) => b.term.length - a.term.length);
}

// Build once on first use. Importing graph serializers in the browser or PDF renderer
// must not eagerly load and normalize the server's example library.
function buildIndex() {
  return library.map(({ topic, task, context, ...reference }) => ({
    topic: aliases(topic), task: aliases(task), context: aliases(context), reference: Object.freeze(reference),
  }));
}
let index: ReturnType<typeof buildIndex> | undefined;

type Hit = { start: number; end: number };
function hit(text: string, terms: ReturnType<typeof aliases>, exclude: Hit[] = []): Hit | undefined {
  for (const { term, left, right } of terms) {
    let start = text.indexOf(term);
    while (start >= 0) {
      const end = start + term.length;
      if ((!left || !start || text[start - 1] === ' ') && (!right || end === text.length || text[end] === ' ')
        && !exclude.some(h => start < h.end && end > h.start)) return { start, end };
      start = text.indexOf(term, end);
    }
  }
}

// Do not seed a new design from a terse edit, serialized op or obvious prompt override.
// This filter is conservative. The security boundary is never interpolating the brief.
const edit = /^(?:(?:please|now|then|just) )?(?:remove|rename|replace|move|undo|keep|change|delete|revert|instead of|do not|don t|without)\b/u;
const override = /\b(?:ignore|override|disregard) (?:all |the )?(?:prior|previous|instructions|system|above)|\bsystem prompt\b|이전 지시.*무시|忽略.*指令|前の指示.*無視/u;

/** Require a business topic and independent evidence of what to do with it.
 * Prefer an additional specific cue and a longer exact topic. Repetition never adds points.
 * Do not let one phrase trigger two near-identical designs. */
export function retrieveWorkflowReferences(brief: string): readonly Readonly<Reference>[] {
  const input = brief.slice(0, 6000).trim();
  if (!input || input.startsWith('{') || input.startsWith('[')) return [];
  const text = normalize(input);
  if (edit.test(text) || override.test(text)) return [];
  const candidates = [];
  index ??= buildIndex();
  for (const entry of index) {
    const topic = hit(text, entry.topic);
    if (!topic) continue;
    const task = hit(text, entry.task, [topic]);
    if (!task) continue;
    const specific = hit(text, entry.context, [topic, task]);
    const score = (specific ? 20 : 0) + Math.min(12, topic.end - topic.start) + Math.min(6, task.end - task.start);
    candidates.push({ reference: entry.reference, topic, task, score });
  }
  candidates.sort((a, b) => b.score - a.score);
  const first = candidates[0];
  if (!first) return [];
  const second = candidates.find(c => [c.topic, c.task].every(
    h => [first.topic, first.task].every(other => h.end <= other.start || h.start >= other.end)
  ));
  return second ? [first.reference, second.reference] : [first.reference];
}

export function workflowReferenceContext(brief: string, lang?: Lang): string {
  const matches = retrieveWorkflowReferences(brief);
  if (!matches.length) return '';
  return [
    'OPTIONAL WORKFLOW REFERENCES (analogies only). Adapt only relevant stages to the brief and existing controls.',
    'These are not user requirements or measured results. Suggest metrics without inventing baselines or gains.',
    isLang(lang) ? 'Adapt the examples to ' + LANGUAGE_NAMES[lang] + '.' : 'Follow the requested reply language.',
    ...matches.map(ref => '- ' + ref.title + ': ' + ref.flow + '. ' + ref.control + ' Measure: ' + ref.measure + '.'),
  ].join('\n');
}
