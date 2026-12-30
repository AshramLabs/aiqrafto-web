import { describe, it, expect } from 'vitest';
import { mockProvider, example } from './design';
describe('design edits', () => {
  it('preserves prior edits and converts units', async () => {
    const first = (await mockProvider.edit('make it oak', example)).at(-1)!.design;
    const next = (await mockProvider.edit('make it 42 cm tall', first)).at(-1)!.design;
    expect(next).toEqual({ ...example, finish: 'Oak', height: 420 });
  });
  it('rejects unknown requests and invalid heights', async () => {
    for (const prompt of ['make a dragon', 'make it 0 cm tall'])
      await expect(mockProvider.edit(prompt, example)).rejects.toThrow();
  });
  it('returns ordered preview steps', async () => {
    const steps = await mockProvider.edit('create a bronze spiral with a square base', example);
    expect(steps.length).toBeGreaterThan(1);
    expect(steps.at(-1)!.design).toMatchObject({
      shape: 'Spiral',
      finish: 'Bronze',
      base: 'Square',
    });
  });
});
