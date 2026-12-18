// The font source for the browser. Vite turns each glob entry into a lazy import: nothing is fetched until a proposal
// is exported, and then only the slices the document's characters live in. The CJK slices are offered at 400 and 700,
// the Latin slices at 400, 500 and 700 (see fonts.ts). Files come from the @fontsource packages (SIL OFL 1.1).
import type { Family, FontSource, Weight } from './fonts.ts';

import { extraFont, fontPackage } from './fonts.ts';

type Loader = () => Promise<string>;

const css = import.meta.glob('/node_modules/@fontsource/noto-sans-{kr,sc,jp}/400.css', { query: '?raw', import: 'default' }) as Record<string, Loader>;
const latin = import.meta.glob('/node_modules/@fontsource/noto-sans-{kr,sc,jp}/files/noto-sans-{kr,sc,jp}-latin*-{400,500,700}-normal.woff', { query: '?url', import: 'default' }) as Record<string, Loader>;
const cjkKr = import.meta.glob('/node_modules/@fontsource/noto-sans-kr/files/noto-sans-kr-[0-9]*-{400,700}-normal.woff', { query: '?url', import: 'default' }) as Record<string, Loader>;
const cjkSc = import.meta.glob('/node_modules/@fontsource/noto-sans-sc/files/noto-sans-sc-[0-9]*-{400,700}-normal.woff', { query: '?url', import: 'default' }) as Record<string, Loader>;
const cjkJp = import.meta.glob('/node_modules/@fontsource/noto-sans-jp/files/noto-sans-jp-[0-9]*-{400,700}-normal.woff', { query: '?url', import: 'default' }) as Record<string, Loader>;

const extraCss = import.meta.glob('./fonts/*/400.css', { query: '?raw', import: 'default' }) as Record<string, Loader>;
const extraFiles = import.meta.glob('./fonts/*/*.woff', { query: '?url', import: 'default' }) as Record<string, Loader>;
const cjk: Partial<Record<Family, Record<string, Loader>>> = { kr: cjkKr, sc: cjkSc, jp: cjkJp };

function pick(table: Record<string, Loader>, path: string): Loader {
  const hit = table[path];
  if (!hit) throw new Error(`font file not bundled: ${path}`);
  return hit;
}

export function webFontSource(): FontSource {
  return {
    async css(family) {
      if (extraFont(family)) return pick(extraCss, `./fonts/${family}/400.css`)();
      const path = `/node_modules/@fontsource/${fontPackage(family)}/400.css`;
      // Vite serves dependency CSS through a workspace junction as static CSS.
      if (import.meta.env.DEV) {
        const response = await fetch(path + '?direct');
        if (!response.ok) throw new Error(`font ${path}: HTTP ${response.status}`);
        return response.text();
      }
      return pick(css, path)();
    },
    async file(family, slice, weight: Weight) {
      const isLatin = slice === 'latin' || slice === 'latin-ext';
      const w = isLatin ? weight : weight >= 600 ? 700 : 400;
      const filename = `${fontPackage(family)}-${slice}-${w}-normal.woff`;
      const path = `/node_modules/@fontsource/${fontPackage(family)}/files/${filename}`;
      let url = path;
      if (extraFont(family)) url = await pick(extraFiles, `./fonts/${family}/${filename}`)();
      else if (!import.meta.env.DEV) url = await pick(isLatin ? latin : cjk[family]!, path)();
      const res = await fetch(url);
      if (!res.ok) throw new Error(`font ${path}: HTTP ${res.status}`);
      return new Uint8Array(await res.arrayBuffer());
    },
  };
}
