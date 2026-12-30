import { HttpClient } from '@angular/common/http';
import {
  AfterViewInit,
  Component,
  DestroyRef,
  ElementRef,
  PLATFORM_ID,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { LocaleStore } from '../../core/i18n/locale.store';
import { GeometryApi } from './geometry.api';

@Component({
  selector: 'app-model-viewer',
  templateUrl: './model-viewer.html',
  styleUrl: './model-viewer.scss',
})
export class ModelViewerComponent implements AfterViewInit {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);
  private readonly http = inject(HttpClient);
  private readonly geometryApi = inject(GeometryApi);
  protected readonly locale = inject(LocaleStore);
  private readonly host = viewChild.required<ElementRef<HTMLDivElement>>('canvasHost');

  readonly fileId = input<string | null>(null);
  readonly previewAvailable = input(false);
  protected readonly loading = signal(false);
  protected readonly failed = signal(false);
  protected readonly loaded = signal(false);

  private readonly hostReady = signal(false);
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(38, 1, 0.01, 100_000);
  private renderer: THREE.WebGLRenderer | null = null;
  private controls: OrbitControls | null = null;
  private model: THREE.Object3D | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private animationFrame = 0;
  private loadVersion = 0;

  constructor() {
    this.destroyRef.onDestroy(() => this.dispose());
    effect(() => {
      const fileId = this.fileId();
      const available = this.previewAvailable();
      if (!this.hostReady()) return;
      void this.loadPreview(fileId, available);
    });
  }

  ngAfterViewInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    try {
      this.createRenderer();
      this.hostReady.set(true);
    } catch {
      this.failed.set(true);
    }
  }

  private createRenderer(): void {
    const element = this.host().nativeElement;
    this.scene.background = new THREE.Color('#e8eeea');
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#b6c4bb', 2.3));

    const keyLight = new THREE.DirectionalLight('#ffffff', 2.6);
    keyLight.position.set(5, 8, 6);
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#c1d9cb', 1.15);
    fillLight.position.set(-5, 1, -3);
    this.scene.add(fillLight);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.2;
    this.renderer.domElement.tabIndex = 0;
    this.renderer.domElement.setAttribute('aria-label', this.locale.text('preview'));
    element.appendChild(this.renderer.domElement);

    this.camera.position.set(4, 3, 5);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.controls.dampingFactor = 0.075;
    this.controls.enablePan = true;
    this.controls.listenToKeyEvents(this.renderer.domElement);
    this.controls.minDistance = 0.02;
    this.controls.maxDistance = 100_000;
    this.controls.addEventListener('change', () => this.render());

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(element);
    this.resize();
    this.animate();
  }

  private async loadPreview(fileId: string | null, available: boolean): Promise<void> {
    const version = ++this.loadVersion;
    this.clearModel();
    this.failed.set(false);
    this.loaded.set(false);
    if (!fileId || !available || !this.renderer) {
      this.loading.set(false);
      this.render();
      return;
    }

    this.loading.set(true);
    let objectUrl: string | null = null;
    try {
      const blob = await firstValueFrom(
        this.http.get(this.geometryApi.previewUrl(fileId), {
          responseType: 'blob',
        }),
      );
      if (version !== this.loadVersion) return;

      objectUrl = URL.createObjectURL(blob);
      const result = await new GLTFLoader().loadAsync(objectUrl);
      if (version !== this.loadVersion) {
        this.disposeObject(result.scene);
        return;
      }

      this.model = result.scene;
      this.scene.add(this.model);
      this.fitModel(this.model);
      this.loaded.set(true);
      this.render();
    } catch {
      if (version === this.loadVersion) this.failed.set(true);
    } finally {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      if (version === this.loadVersion) this.loading.set(false);
    }
  }

  private fitModel(model: THREE.Object3D): void {
    const bounds = new THREE.Box3().setFromObject(model);
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    const largestDimension = Math.max(size.x, size.y, size.z, 0.01);

    model.position.sub(center);
    const distance = largestDimension * 2.25;
    this.camera.near = Math.max(largestDimension / 10_000, 0.001);
    this.camera.far = Math.max(largestDimension * 100, 100);
    this.camera.position.set(distance * 0.8, distance * 0.6, distance);
    this.camera.updateProjectionMatrix();
    this.controls?.target.set(0, 0, 0);
    this.controls?.update();
  }

  private resize(): void {
    if (!this.renderer) return;
    const { width, height } = this.host().nativeElement.getBoundingClientRect();
    if (width <= 0 || height <= 0) return;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.render();
  }

  private animate(): void {
    if (!this.renderer) return;
    this.controls?.update();
    this.render();
    this.animationFrame = requestAnimationFrame(() => this.animate());
  }

  private render(): void {
    if (this.renderer) this.renderer.render(this.scene, this.camera);
  }

  private clearModel(): void {
    if (!this.model) return;
    this.scene.remove(this.model);
    this.disposeObject(this.model);
    this.model = null;
  }

  private disposeObject(root: THREE.Object3D): void {
    const textures = new Set<THREE.Texture>();
    root.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.geometry.dispose();
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) {
        for (const value of Object.values(material)) {
          if (value instanceof THREE.Texture) textures.add(value);
        }
        material.dispose();
      }
    });
    for (const texture of textures) {
      const image = texture.image;
      texture.dispose();
      if (typeof ImageBitmap !== 'undefined' && image instanceof ImageBitmap) {
        image.close();
      }
    }
  }

  private dispose(): void {
    this.loadVersion += 1;
    if (this.animationFrame) cancelAnimationFrame(this.animationFrame);
    this.resizeObserver?.disconnect();
    this.controls?.dispose();
    this.clearModel();
    this.renderer?.dispose();
    this.renderer?.domElement.remove();
    this.renderer = null;
  }
}
