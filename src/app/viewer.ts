import { buildParts } from './parts';
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { STLExporter } from 'three/addons/exporters/STLExporter.js';
import type { Design } from './design';

function grain() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d')!,
    img = ctx.createImageData(c.width, c.height);
  for (let y = 0; y < 512; y++)
    for (let x = 0; x < 1024; x++) {
      const a = (x * Math.PI) / 512,
        b = (y * Math.PI) / 256;
      const v =
        b * 40 +
        2 * Math.sin(a * 2 + b * 3) +
        1.2 * Math.sin(3 * a + b * 7) +
        0.4 * Math.cos(7 * a - 5 * b);
      const tone =
        211 +
        16 * Math.sin(v) +
        9 * Math.sin(v * 3) +
        13 * Math.cos(v * 0.5) +
        24 * Math.random() -
        28 * Math.pow(Math.abs(Math.cos(v * 2)), 18);
      img.data.set([tone, tone, tone, 255], 4 * (x + y * 1024));
    }
  ctx.putImageData(img, 0, 0);
  const map = new T.CanvasTexture(c);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(3, 1);
  map.anisotropy = 4;
  return map;
}
function sculpture(d: Design) {
  const points = [];
  const closed = d.shape !== 'Spiral';
  for (let i = 0; i < (closed ? 240 : 241); i++) {
    const t = (i * Math.PI) / 120,
      s = Math.sin,
      c = Math.cos;
    const [x, y, z] =
      d.shape === 'Knot'
        ? [0.75 * (s(t) + 2 * s(2 * t)), c(t) - 2 * c(2 * t), 1.04 * s(3 * t)]
        : d.shape === 'Loop'
          ? [1.65 * s(t), 2.6 * c(t), 0.95 * s(2 * t)]
          : [1.65 * s(t * 2), i / 44 - 2.7, 1.65 * c(t * 2)];
    points.push(new T.Vector3(x * d.width, y, z));
  }
  const path = new T.CatmullRomCurve3(points, closed);
  const g = new T.TubeGeometry(path, 320, 0.49 * d.thickness, 48, closed);
  const pos = g.attributes['position'],
    colors = [];
  // Soften the light where two strands approach each other.
  const v = new T.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    let occlusion = 0;
    for (let j = 0; j < points.length; j += 4) {
      const dist = v.distanceToSquared(points[j]);
      if (dist < 2.8) occlusion += Math.exp(-dist * 1.6);
    }
    const shade = Math.exp(-0.095 * occlusion);
    colors.push(shade, shade, shade);
  }
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  if (!closed) {
    const indices = Array.from(g.index!.array);
    for (let i = 1; i < 47; i++) {
      const end = 320 * 49;
      indices.push(0, i, i + 1, end, end + i + 1, end + i);
    }
    g.setIndex(indices);
  }
  g.center();
  g.computeBoundingBox();
  const b = g.boundingBox!,
    base = d.base === 'None' ? 0 : 22;
  g.scale(44, (d.height - base) / (b.max.y - b.min.y), 44);
  g.translate(0, (d.height + base) / 2, 0);
  return g;
}

export function mount(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(32, 1, 1, 5000);
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.minDistance = 175;
  controls.maxDistance = 1700;
  const model = new T.Group();
  scene.add(model);
  const map = grain();
  const shadow = document.createElement('canvas');
  shadow.width = shadow.height = 256;
  const ctx = shadow.getContext('2d')!,
    gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  gradient.addColorStop(0, '#1c150f99');
  gradient.addColorStop(0.42, '#31251d66');
  gradient.addColorStop(1, '#38261600');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 256);
  const shadowMap = new T.CanvasTexture(shadow);
  const floor = new T.Mesh(
    new T.PlaneGeometry(375, 310),
    new T.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(17, -151, -6);
  scene.add(floor);
  scene.add(new T.HemisphereLight(0xfffaff, 0xd3c2b9, 1.28));
  function light(x: number, y: number, z: number, n: number) {
    const l = new T.DirectionalLight(0xfff4e3, n);
    l.position.set(x, y, z);
    scene.add(l);
  }
  light(-4, 6, 3, 2.4);
  light(2, 3, -4, 3);
  light(5, 1, 3, 0.42);
  function render() {
    renderer.render(scene, camera);
  }
  let onMove: ((position: T.Vector3) => void) | undefined;
  let following = false;
  controls.addEventListener('change', () => {
    render();
    if (!following) onMove?.(camera.position);
  });
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = Math.max(37, Math.min(96, 37 / camera.aspect));
    camera.setViewOffset(w, h, 0, w > 760 ? h * 0.045 : 0, w, h);
    camera.updateProjectionMatrix();
    render();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  function reset() {
    camera.position.set(155, 132, 695);
    controls.update();
    render();
  }
  resize();
  reset();
  function clear() {
    for (const mesh of model.children as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>[]) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    model.clear();
  }
  return {
    reset,
    linkCamera(listener: (position: T.Vector3) => void) {
      onMove = listener;
    },
    follow(position: T.Vector3) {
      following = true;
      camera.position.copy(position);
      controls.update();
      following = false;
    },
    zoom(factor: number) {
      camera.position.setLength(T.MathUtils.clamp(camera.position.length() * factor, 175, 1700));
      controls.update();
      render();
    },
    update(d: Design, full = d) {
      clear();
      const wood = d.finish === 'Oak' || d.finish === 'Walnut';
      const material = new T.MeshStandardMaterial({
        color: { Oak: 0xd9a568, Walnut: 0x94532f, Bronze: 0xc08045, Porcelain: 0xf6f5f0 }[d.finish],
        map: wood ? map : null,
        roughness: wood ? 0.48 : 0.32,
        metalness: d.finish === 'Bronze' ? 0.55 : 0,
        vertexColors: true,
      });
      const generated = d.parts ? buildParts(d, full) : null;
      if (generated) {
        material.vertexColors = false;
        for (const g of generated.visible) model.add(new T.Mesh(g, material));
      } else model.add(new T.Mesh(sculpture(d), material));
      if (d.base !== 'None') {
        const geo =
          d.base === 'Square'
            ? new RoundedBoxGeometry(154, 22, 154, 3, 3)
            : new T.LatheGeometry(
                [
                  [0, -11],
                  [76, -11],
                  [79, -10],
                  [80, -8],
                  [80, 8],
                  [79, 10],
                  [76, 11],
                  [0, 11],
                ].map(([x, y]) => new T.Vector2(x, y)),
                128,
              );
        const mat = material.clone();
        mat.vertexColors = false;
        mat.color.multiplyScalar(0.76);
        const base = new T.Mesh(geo, mat);
        base.position.y = 11;
        model.add(base);
      }
      const scale = Math.min(1, 325 / d.height, 340 / (generated?.span || 1));
      model.scale.setScalar(scale);
      model.position.y = (-d.height * scale) / 2;
      floor.position.y = model.position.y - 1;
      floor.scale.setScalar(scale);
      render();
    },
    download(name: string) {
      const copy = model.clone();
      copy.scale.setScalar(1);
      copy.position.set(0, 0, 0);
      copy.rotation.x = Math.PI / 2;
      copy.updateMatrixWorld(true);
      const data = new STLExporter().parse(copy, { binary: true });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(
        new Blob([data.buffer as ArrayBuffer], { type: 'model/stl' }),
      );
      link.download = name + '.stl';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    },
    dispose() {
      observer.disconnect();
      controls.dispose();
      clear();
      map.dispose();
      floor.geometry.dispose();
      floor.material.dispose();
      shadowMap.dispose();
      renderer.dispose();
    },
  };
}
