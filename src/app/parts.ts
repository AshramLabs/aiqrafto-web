import { surface } from './surfaces';
import * as T from 'three';
import { Design, Part } from './design';

function geometry(part: Part) {
  const g = {
    curve: () => surface('curve', part.profile),
    sweep: () => surface('sweep', part.profile),
    organic: () => surface('organic', part.profile),
    sphere: () => new T.SphereGeometry(0.5, 40, 28),
    cylinder: () => new T.CylinderGeometry(0.5, 0.5, 1, 48),
    cone: () => new T.ConeGeometry(0.5, 1, 48),
    box: () => new T.BoxGeometry(),
    torus: () => new T.TorusGeometry(0.36, 0.14, 24, 64).scale(1, 1, 1 / 0.28),
  }[part.kind]();
  g.scale(part.size[0], part.size[1], part.size[2]);
  const [x, y, z] = part.rotation.map(T.MathUtils.degToRad);
  g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(x, y, z)));
  g.translate(part.center[0], part.center[1], part.center[2]);
  return g;
}

export function buildParts(d: Design, full = d) {
  const geometries = full.parts!.map(geometry);
  const bounds = new T.Box3();
  for (const g of geometries) {
    g.computeBoundingBox();
    bounds.union(g.boundingBox!);
  }
  const center = bounds.getCenter(new T.Vector3());
  const base = d.base === 'None' ? 0 : 22;
  const scale = (d.height - base) / (bounds.max.y - bounds.min.y);
  const visible = geometries.splice(0, d.parts!.length);
  for (const g of geometries) g.dispose();
  for (const g of visible) {
    g.translate(-center.x, -bounds.min.y, -center.z);
    g.scale(scale * d.width, scale, scale * d.thickness);
    g.translate(0, base, 0);
  }
  const size = bounds.getSize(new T.Vector3());
  return { visible, span: scale * Math.max(size.x * d.width, size.z * d.thickness) };
}
