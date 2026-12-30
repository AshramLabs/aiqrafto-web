import * as T from 'three';
import type { Part } from './design';

const defaults = {
  curve: [80, 0, 0],
  sweep: [55, 80, 40],
  organic: [0, 38, 0],
};

// Build closed rings in the moving frame of a planar spline. One vertex at
// each pole keeps the tips sealed even when the profile bends or twists.
export function surface(kind: keyof typeof defaults, profile?: Part['profile']) {
  const [bend, taper, twist] = (profile ?? defaults[kind]).map((n) => n / 100);
  const organic = kind === 'organic';
  const radius = organic ? 0.44 : kind === 'sweep' ? 0.23 : 0.12;
  const depth = kind === 'sweep' ? 0.26 : organic ? 0.88 : 1;
  const offset = bend * (organic ? 0.12 : 0.35);
  const path = new T.CatmullRomCurve3([
    new T.Vector3(0, -0.5, 0),
    new T.Vector3(offset * 0.75, -0.25, 0),
    new T.Vector3(offset, 0, 0),
    new T.Vector3(offset * 0.75, 0.25, 0),
    new T.Vector3(0, 0.5, 0),
  ]);
  const rows = 56,
    cols = 32;
  const vertices: number[] = [],
    triangles: number[] = [],
    uv: number[] = [];
  const vertex = (row: number, col: number) => {
    if (row === 0) return 0;
    if (row === rows) return 1 + (rows - 1) * cols;
    return 1 + (row - 1) * cols + (col % cols);
  };
  for (let i = 0; i <= rows; i++) {
    const t = i / rows,
      center = path.getPoint(t),
      tangent = path.getTangent(t);
    const angle = twist * Math.PI * (t - 0.5);
    const envelope = organic
      ? Math.sqrt(4 * t * (1 - t))
      : kind === 'sweep'
        ? Math.sin(Math.PI * t) ** 0.55
        : Math.sqrt(1 - Math.max(0, 1 - 10 * Math.min(t, 1 - t)) ** 2);
    const r = radius * envelope * (1 + taper * (0.5 - t) * 1.6);
    for (let j = 0; j < (i === 0 || i === rows ? 1 : cols); j++) {
      const a = (j * 2 * Math.PI) / cols;
      const x = Math.cos(a) * r,
        z = Math.sin(a) * r * depth;
      const u = x * Math.cos(angle) - z * Math.sin(angle);
      vertices.push(
        center.x + u * tangent.y,
        center.y - u * tangent.x,
        x * Math.sin(angle) + z * Math.cos(angle),
      );
      uv.push(t, j / cols);
    }
    if (i === rows) break;
    for (let j = 0; j < cols; j++) {
      const a = vertex(i, j),
        b = vertex(i + 1, j),
        c = vertex(i + 1, j + 1),
        d = vertex(i, j + 1);
      if (i < rows - 1) triangles.push(a, b, c);
      if (i > 0) triangles.push(a, c, d);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(triangles);
  g.computeVertexNormals();
  g.center();
  g.computeBoundingBox();
  const size = g.boundingBox!.getSize(new T.Vector3());
  return g.scale(1 / size.x, 1 / size.y, 1 / size.z);
}
