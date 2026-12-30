import { InjectionToken } from '@angular/core';
export const finishes = ['Walnut', 'Oak', 'Bronze', 'Porcelain'] as const;
export const kinds = [
  'sphere',
  'box',
  'cone',
  'cylinder',
  'torus',
  'curve',
  'sweep',
  'organic',
] as const;
export type Part = {
  name: string;
  kind: (typeof kinds)[number];
  center: number[];
  size: number[];
  rotation: number[];
  profile?: number[];
};
export type Design = {
  shape: string;
  parts?: Part[];
  finish: (typeof finishes)[number];
  height: number;
  width: number;
  thickness: number;
  base: 'Round' | 'Square' | 'None';
};
export const example: Design = {
  shape: 'Knot',
  finish: 'Walnut',
  height: 300,
  width: 1,
  thickness: 1,
  base: 'Round',
};
export type Step = { label: string; design: Design };
export interface DesignProvider {
  name: string;
  edit(prompt: string, current: Design, signal?: AbortSignal): Promise<Step[]>;
}
export const mockProvider: DesignProvider = {
  name: 'Mock AI',
  async edit(prompt, current) {
    const p = prompt.toLowerCase(),
      steps: Step[] = [];
    let d = current;
    function change(label: string, patch: Partial<Design>) {
      d = { ...d, ...patch };
      steps.push({ label, design: d });
    }
    const base = /no base|without (a |the )?(base|pedestal)|remove.*(base|pedestal)/.test(p)
      ? 'None'
      : /square/.test(p)
        ? 'Square'
        : /round|circular|add.*(base|pedestal)/.test(p)
          ? 'Round'
          : null;
    if (base) change(base === 'None' ? 'Removed the base' : base + ' base', { base });
    const shape = /spiral|helix/.test(p)
      ? 'Spiral'
      : /knot|trefoil/.test(p)
        ? 'Knot'
        : /loop|ring|oval/.test(p)
          ? 'Loop'
          : null;
    if (shape) change(shape + ' form', { shape, parts: undefined });
    const size = p.match(/(-?\d+(?:\.\d+)?)\s*(mm|cm|m)\b/);
    const height = size
      ? Math.round(Number(size[1]) * (size[2] === 'm' ? 1000 : size[2] === 'cm' ? 10 : 1))
      : /taller|higher/.test(p)
        ? Math.round(d.height * 1.2)
        : /shorter|smaller/.test(p)
          ? Math.round(d.height * 0.8)
          : null;
    if (height !== null) {
      if (height < 100 || height > 800)
        throw Error('Choose a total height between 100 and 800 mm.');
      change('Height set to ' + height + ' mm', { height });
    }
    if (/wider|narrower/.test(p))
      change('Adjusted the width', {
        width: Math.min(1.6, Math.max(0.6, d.width * (p.includes('wider') ? 1.2 : 0.8))),
      });
    if (/thicker|thinner|slimmer/.test(p))
      change('Adjusted the thickness', {
        thickness: Math.min(
          1.3,
          Math.max(0.6, d.thickness * (p.includes('thicker') ? 1.15 : 0.85)),
        ),
      });
    const finish = finishes.find((f) => new RegExp('\\b' + f.toLowerCase() + '\\b').test(p));
    if (finish) change(finish + ' finish', { finish });
    if (!steps.length)
      throw Error(
        'I can model a knot, spiral or loop. Try “Make a bronze spiral with a square base” or “Make it 35 cm tall”.',
      );
    return steps;
  },
};
export const DESIGN_PROVIDER = new InjectionToken<DesignProvider>('Design provider', {
  providedIn: 'root',
  factory: () => mockProvider,
});

// Hand-authored example for inspecting all three spline profiles without inference.
export const surfaceSample: Design = {
  ...example,
  shape: 'Bloom',
  finish: 'Bronze',
  parts: [
    {
      name: 'Curved stem',
      kind: 'curve',
      center: [0, 34, 0],
      size: [16, 68, 6],
      rotation: [0, 0, 0],
      profile: [68, 28, 0],
    },
    {
      name: 'Swept leaf',
      kind: 'sweep',
      center: [18, 43, 0],
      size: [18, 44, 8],
      rotation: [0, 0, -36],
      profile: [-38, 52, 55],
    },
    {
      name: 'Organic bud',
      kind: 'organic',
      center: [-5, 78, 0],
      size: [31, 42, 30],
      rotation: [0, 0, 0],
      profile: [8, 42, 0],
    },
    {
      name: 'Left petal',
      kind: 'sweep',
      center: [-20, 80, 5],
      size: [18, 48, 13],
      rotation: [0, 0, 26],
      profile: [-45, 68, 30],
    },
    {
      name: 'Right petal',
      kind: 'sweep',
      center: [10, 80, 5],
      size: [18, 48, 13],
      rotation: [0, 0, -26],
      profile: [45, 68, -30],
    },
  ],
};
