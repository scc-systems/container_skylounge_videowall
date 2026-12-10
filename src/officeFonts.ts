// Free fonts with the same letter widths as the common Office fonts, so text
// in a .pptx wraps the way it does in PowerPoint. Browsers can't see the fonts
// inside Office on a Mac, and most visitors won't have them anyway.
//
// Each face tries the real font first (local()), e.g. Calibri on Windows, and
// falls back to the bundled one. All are SIL Open Font License, via Fontsource.
// Only the Latin subset is bundled; other scripts fall back per character.

import type { FontFaceConfig } from '@aiden0z/pptx-renderer';

const files = import.meta.glob<string>(
  '../node_modules/@fontsource/{carlito,caladea,arimo,tinos,cousine}/files/*-latin-{400,700}-{normal,italic}.woff2',
  { query: '?url', import: 'default', eager: true },
);

/** Office family -> bundled lookalike. */
const SUBSTITUTES: Record<string, string> = {
  Calibri: 'carlito',
  'Calibri Light': 'carlito',
  Cambria: 'caladea',
  Arial: 'arimo',
  Helvetica: 'arimo',
  'Helvetica Neue': 'arimo',
  'Times New Roman': 'tinos',
  Times: 'tinos',
  'Courier New': 'cousine',
  Courier: 'cousine',
};

function fileFor(font: string, weight: number, style: string): string | undefined {
  const key = Object.keys(files).find((k) => k.endsWith(`/${font}-latin-${weight}-${style}.woff2`));
  return key ? files[key] : undefined;
}

function localName(family: string, weight: number, style: string): string {
  const parts = [family];
  if (weight === 700) parts.push('Bold');
  if (style === 'italic') parts.push('Italic');
  return parts.join(' ');
}

export const OFFICE_FONT_FACES: FontFaceConfig[] = Object.entries(SUBSTITUTES).flatMap(([family, font]) =>
  [400, 700].flatMap((weight) =>
    ['normal', 'italic'].flatMap((style) => {
      const url = fileFor(font, weight, style);
      if (!url) return [];
      return [
        {
          family,
          source: `local('${localName(family, weight, style)}'), url(${url}) format('woff2')`,
          descriptors: { weight: String(weight), style },
        },
      ];
    }),
  ),
);

/**
 * Is a font installed on this laptop? Text drawn in it measures differently
 * from the generic fallback fonts if (and only if) the browser has it.
 */
export function isInstalled(font: string): boolean {
  const ctx = document.createElement('canvas').getContext('2d');
  if (!ctx) return true;
  const sample = 'mmmmmmmmmmlli1WQ@#';
  return ['monospace', 'serif', 'sans-serif'].some((base) => {
    ctx.font = `72px ${base}`;
    const plain = ctx.measureText(sample).width;
    ctx.font = `72px "${font}", ${base}`;
    return ctx.measureText(sample).width !== plain;
  });
}

/** Fonts the deck uses that we can't draw faithfully on this laptop. */
export function missingFonts(used: string[], embedded: string[]): string[] {
  const have = new Set([...embedded, ...Object.keys(SUBSTITUTES)]);
  return used.filter((f) => !have.has(f) && !isInstalled(f));
}
