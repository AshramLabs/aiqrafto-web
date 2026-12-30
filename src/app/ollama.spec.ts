import { Box3 } from 'three';
import { buildParts } from './parts';
import { describe, it, expect, vi } from 'vitest';
import { parseScene, ollamaProvider } from './ollama';
import { example } from './design';
const part = {
  name: 'body',
  kind: 'sphere' as const,
  center: [0, 40, 0],
  size: [50, 80, 40],
  rotation: [0, 0, 0],
};
const scene = {
  title: 'Bird',
  height: 300,
  base: 'Round',
  finish: 'Oak',
  parts: [part, { ...part, name: 'head', center: [0, 90, 0] }],
};
describe('Ollama studio', () => {
  it('rejects unsafe and malformed model output', () => {
    for (const bad of [
      { parts: [] },
      { height: 900 },
      { parts: Array(25).fill(part) },
      { parts: [{ ...part, kind: 'script' }] },
      { parts: [{ ...part, size: [0, 10, 20] }] },
      { parts: [{ ...part, center: [0, Infinity, 0] }] },
    ])
      expect(() => parseScene({ ...scene, ...bad })).toThrow();
  });
  it('sends the current model and stages the generated parts', async () => {
    const request = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(
        new Response(JSON.stringify({ message: { content: JSON.stringify(scene) } })),
      );
    try {
      const result = await ollamaProvider.edit('a bird', parseScene(scene));
      expect(result.at(-1)?.design.parts).toEqual(scene.parts);
      expect(request.mock.calls[0][1]?.body).toContain('Bird');
      expect(result[0].design.parts?.length).toBe(1);
    } finally {
      request.mockRestore();
    }
  });
});

it('keeps scale stable during construction and places the finished model on the base', () => {
  const full = parseScene(scene);
  const final = buildParts(full);
  const partial = buildParts({ ...full, parts: [part] }, full);
  const bounds = new Box3();
  for (const g of final.visible) {
    g.computeBoundingBox();
    bounds.union(g.boundingBox!);
  }
  partial.visible[0].computeBoundingBox();
  expect(partial.visible[0].boundingBox).toEqual(final.visible[0].boundingBox);
  expect(bounds.min.y).toBeCloseTo(22);
  expect(bounds.max.y).toBeCloseTo(300);
});
it('reports an unavailable model instead of silently substituting the mock', async () => {
  const fetch = vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(new Response(null, { status: 404 }));
  try {
    await expect(ollamaProvider.edit('a bird', parseScene(scene))).rejects.toThrow('ollama pull');
  } finally {
    fetch.mockRestore();
  }
});

it('accepts curved, swept and organic geometry and rejects extreme profiles', () => {
  for (const kind of ['curve', 'sweep', 'organic']) {
    const spec = { ...scene, parts: [{ ...part, kind, profile: [30, 40, 55] }] };
    const d = parseScene(spec);
    const g = buildParts(d).visible[0];
    g.computeBoundingBox();
    expect(g.boundingBox!.max.y).toBeCloseTo(300);
    expect(g.boundingBox!.min.y).toBeCloseTo(22);
    expect(g.attributes['normal'].array.every(Number.isFinite)).toBe(true);
    expect(() =>
      parseScene({ ...scene, parts: [{ ...part, kind, profile: [101, 0, 0] }] }),
    ).toThrow();
  }
});

it('seals all surface edges and responds to profile changes', () => {
  for (const kind of ['curve', 'sweep', 'organic']) {
    const render = (bend: number) =>
      buildParts(parseScene({ ...scene, parts: [{ ...part, kind, profile: [bend, 30, 50] }] }))
        .visible[0];
    const mesh = render(60);
    const triangles = mesh.index!.array;
    const edges = new Map<string, number>();
    for (let i = 0; i < triangles.length; i += 3) {
      for (let j = 0; j < 3; j++) {
        const a = triangles[i + j],
          b = triangles[i + ((j + 1) % 3)];
        const key = Math.min(a, b) + '-' + Math.max(a, b);
        edges.set(key, (edges.get(key) ?? 0) + 1);
      }
    }
    expect([...edges.values()].every((count) => count === 2)).toBe(true);
    expect(render(-60).attributes['position'].array).not.toEqual(mesh.attributes['position'].array);
  }
});

it('replays all six original responses with matching prompts', async () => {
  const { samples } = await import('./comparison-data');
  expect(samples).toHaveLength(3);
  for (const pair of samples) {
    expect(pair.map((s) => s.model)).toEqual(['qwen3:1.7b', 'qwen3:4b']);
    expect(pair[0].prompt).toEqual(pair[1].prompt);
    for (const run of pair) {
      const d = parseScene(run.scene);
      expect(buildParts(d).visible).toHaveLength(run.scene.parts.length);
    }
  }
});
