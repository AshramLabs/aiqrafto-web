import { Design, DesignProvider, finishes, kinds, Part } from './design';

const bases = ['Round', 'Square', 'None'];
const vector = (minimum: number, maximum: number) => ({
  type: 'array',
  items: { type: 'integer', minimum, maximum },
  minItems: 3,
  maxItems: 3,
});
const record = (properties: Record<string, unknown>) => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
const schema = record({
  title: { type: 'string', maxLength: 32 },
  finish: { type: 'string', enum: finishes },
  base: { type: 'string', enum: bases },
  height: { type: 'integer', minimum: 100, maximum: 800 },
  parts: {
    type: 'array',
    minItems: 1,
    maxItems: 24,
    items: {
      ...record({
        name: { type: 'string', maxLength: 40 },
        kind: { type: 'string', enum: kinds },
        center: vector(-200, 200),
        size: vector(1, 200),
        rotation: vector(-360, 360),
        profile: vector(-100, 100),
      }),
      required: ['name', 'kind', 'center', 'size', 'rotation'],
    },
  },
});

function validVector(v: unknown, lo: number, hi: number) {
  return (
    Array.isArray(v) && v.length === 3 && v.every((n) => Number.isInteger(n) && n >= lo && n <= hi)
  );
}
function label(v: unknown, max: number) {
  return typeof v === 'string' && v.trim().length > 0 && v.length <= max;
}
export function parseScene(value: unknown): Design {
  const s = value as Design & { title: string; parts: Part[] };
  if (
    !s ||
    !label(s.title, 32) ||
    !finishes.includes(s.finish) ||
    !bases.includes(s.base) ||
    !Number.isInteger(s.height) ||
    s.height < 100 ||
    s.height > 800 ||
    !Array.isArray(s.parts) ||
    !s.parts.length ||
    s.parts.length > 24 ||
    !s.parts.every(
      (p) =>
        p &&
        label(p.name, 40) &&
        kinds.includes(p.kind) &&
        validVector(p.center, -200, 200) &&
        validVector(p.size, 1, 200) &&
        validVector(p.rotation, -360, 360) &&
        (p.profile === undefined || validVector(p.profile, -100, 100)),
    )
  )
    throw Error('Ollama returned invalid geometry. Try a simpler description.');
  return {
    shape: s.title.trim().replace(new RegExp('^' + s.finish + ' +', 'i'), '') || 'Sculpture',
    finish: s.finish,
    base: s.base,
    height: s.height,
    width: 1,
    thickness: 1,
    parts: s.parts,
  };
}

const reference = {
  title: 'Snowman',
  finish: 'Porcelain',
  base: 'Round',
  height: 300,
  parts: [
    { name: 'Bottom', kind: 'sphere', center: [0, 24, 0], size: [52, 48, 52], rotation: [0, 0, 0] },
    { name: 'Torso', kind: 'sphere', center: [0, 57, 0], size: [40, 40, 40], rotation: [0, 0, 0] },
    { name: 'Head', kind: 'sphere', center: [0, 85, 0], size: [30, 30, 30], rotation: [0, 0, 0] },
    {
      name: 'Left eye',
      kind: 'sphere',
      center: [-6, 88, 13],
      size: [5, 5, 5],
      rotation: [0, 0, 0],
    },
    {
      name: 'Right eye',
      kind: 'sphere',
      center: [6, 88, 13],
      size: [5, 5, 5],
      rotation: [0, 0, 0],
    },
    { name: 'Nose', kind: 'cone', center: [0, 83, 19], size: [7, 15, 7], rotation: [90, 0, 0] },
  ],
};
const instructions = `You design stylized 3D sculptures. Return a complete scene. For new requests replace the old subject. For edits preserve unrelated parts. Give a short subject title. Use 5-12 overlapping solid parts for a recognizable silhouette. Coordinates are [x,y,z], Y UP, positive Z toward viewer, X right. Ground at y=0. Aim for 100 units total height. Center is the middle of each part. Size is full width, height, depth (not radii). Rotation is [x,y,z] degrees, normally [0,0,0]. Cone points up, cylinder vertical, torus hole faces viewer. Use organic for smooth pear-shaped bodies, heads or buds, curve for curved tubular stems or limbs, sweep for tapered ribbon wings, fins or leaves. These three support optional profile [bend, taper, twist] integers from -100 to 100. Bend bows sideways, positive taper narrows the top, twist rotates the cross section. Use these when appropriate. For stacked parts align X and Z and set Y using half heights so parts meet. Place facial details on the front surface at positive Z. Mirror paired parts about x=0. Never add a pedestal to parts: base is generated separately. Height is total mm, default 300. Choose Walnut, Oak, Bronze or Porcelain.`;
export function createOllamaProvider(model: 'qwen3:1.7b' | 'qwen3:4b'): DesignProvider {
  return {
    name: model,
    async edit(prompt, current, signal) {
      const response = await fetch('http://127.0.0.1:11434/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: signal
          ? AbortSignal.any([signal, AbortSignal.timeout(420000)])
          : AbortSignal.timeout(420000),
        body: JSON.stringify({
          model,
          stream: false,
          think: false,
          format: schema,
          options: { temperature: 0.2, seed: 42, num_thread: 5, num_ctx: 4096, num_predict: 1800 },
          messages: [
            { role: 'system', content: instructions },
            { role: 'user', content: 'Make a porcelain snowman with a carrot nose' },
            { role: 'assistant', content: JSON.stringify(reference) },
            {
              role: 'user',
              content:
                (current.parts ? 'Previous design: ' + JSON.stringify(current) : '') +
                '\nRequest: ' +
                prompt +
                '\nUse realistic dimensions in a 100 unit scene. Vary Y for height, X for left/right, Z for depth. Give the main body a width of 25 to 60 units. Compact JSON.',
            },
          ],
        }),
      }).catch((e: Error) => {
        if (e.name === 'AbortError') throw Error('Generation stopped.');
        if (e.name === 'TimeoutError') throw Error('Ollama timed out. Try fewer parts.');
        throw Error('Cannot reach local Ollama. Start Ollama on port 11434 or switch to Mock AI.');
      });
      if (!response.ok)
        throw Error(
          response.status === 404
            ? 'Install the local model with ollama pull ' + model + '.'
            : 'Local generation failed (' +
                response.status +
                '). Check Ollama and available memory.',
        );
      const result = await response.json();
      if (result.done_reason === 'length')
        throw Error('The design was too complex. Ask for fewer parts.');
      let data: unknown;
      try {
        data = JSON.parse(result.message.content);
      } catch {
        throw Error('Ollama returned incomplete geometry. Please retry.');
      }
      const design = parseScene(data);
      const parts = design.parts!;
      return parts.map((p, i) => ({
        label: p.name,
        design: { ...design, parts: parts.slice(0, i + 1) },
      }));
    },
  };
}
export const ollamaProvider = createOllamaProvider('qwen3:4b');
export const smallProvider = createOllamaProvider('qwen3:1.7b');
