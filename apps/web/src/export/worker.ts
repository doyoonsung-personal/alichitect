// Worker entry for the web proposal renderer. All asset reads use the application's private assets binding.
import type { RenderProposal } from '../../../worker/src/mcp-pdf-types.ts';
import kr from '@fontsource/noto-sans-kr/400.css?raw';
import sc from '@fontsource/noto-sans-sc/400.css?raw';
import jp from '@fontsource/noto-sans-jp/400.css?raw';
import devanagari from './fonts/devanagari/400.css?raw';
import telugu from './fonts/telugu/400.css?raw';
import bengali from './fonts/bengali/400.css?raw';
import sans from './fonts/sans/400.css?raw';
import { fontPackage } from './fonts.ts';
import { proposalTitle } from './strings.ts';
import { catalog } from '../catalog/catalog.ts';
import { DEFAULT_CANVAS, layoutFor } from '../canvas/layout.ts';
import { LOGOS } from '../icons/brand.generated.ts';
import { routeChannels } from '../routing/channel.ts';
import { newSessionRecord, emptyRevision } from '../store/reducer.ts';
import type { SessionRecord } from '../store/types.ts';
import { generateProposalPdf } from './generate.ts';
declare const __PDF_FONT_PATHS__: Record<string, string>;

export const renderProposal: RenderProposal = async (d, options, asset) => {
  const title = proposalTitle(options.lang, options.title);
  const session: SessionRecord = {
    ...newSessionRecord(d.designId, d.updatedAt), memory: d.memory, title, mode: d.mode,
    revisions: [{ ...emptyRevision(d.revision, '', d.updatedAt), status: 'done', note: d.summary, mode: d.mode }],
  };
  const brand = LOGOS[options.lang === 'zh' ? 'zh' : 'en'];
  const result = await generateProposalPdf({
    session, graph: d.memory.graph, layout: layoutFor(d.memory.graph, catalog, null, DEFAULT_CANVAS),
    catalog, lang: options.lang, title, customer: options.customer || '',
    now: new Date(d.updatedAt), audience: options.audience, draft: options.draft, route: async request => routeChannels(request),
    logo: { svg: await (await asset('/' + brand.file)).text(), aspect: brand.aspect },
    fontSource: {
      css: async family => ({ kr, sc, jp, devanagari, bengali, telugu, sans })[family],
      async file(family, slice, weight) {
        const w = slice === 'latin' || slice === 'latin-ext' ? weight : weight >= 600 ? 700 : 400;
        const path = __PDF_FONT_PATHS__[`${fontPackage(family)}-${slice}-${w}-normal`];
        if (!path) throw Error('Missing PDF font slice');
        return new Uint8Array(await (await asset(path)).arrayBuffer());
      },
    },
  });
  return { bytes: result.bytes, fileName: result.fileName };
};
