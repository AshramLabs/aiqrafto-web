import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  signal,
  viewChildren,
  output,
} from '@angular/core';
import { parseScene } from './ollama';

import type { mount } from './viewer';

type Sample = {
  prompt: string;
  model: string;
  seconds: number;
  scene: { height: number; parts: { name: string; kind: string }[] };
};
@Component({
  selector: 'studio-comparison',
  template: `
    <div class="top">
      <h2>Qwen3 comparison</h2>
      <button (click)="close.emit()">Back to studio</button>
    </div>
    <nav aria-label="Test prompts">
      @for (name of subjects; track name) {
        <button
          [attr.aria-pressed]="index() === $index"
          (click)="show($index)"
          [disabled]="!samples.length"
        >
          {{ name }}
        </button>
      }
    </nav>
    <p class="prompt">{{ message() || samples[index()]?.[0]?.prompt }}</p>
    <div class="pair">
      @for (label of ['1.7B', '4B']; track label) {
        <article>
          <canvas #preview [attr.aria-label]="'Qwen3 ' + label + ' sculpture'"></canvas>
          <div class="info">
            <strong>Qwen3 {{ label }}</strong>
            @if (samples[index()]?.[$index]; as run) {
              <span
                >{{ run.seconds.toFixed(1) }} s · {{ run.scene.parts.length }} parts ·
                {{ run.scene.height }} mm</span
              >
            }
          </div>
          @if (samples[index()]?.[$index]; as run) {
            <details>
              <summary>Parts</summary>
              @for (part of run.scene.parts; track $index) {
                <div>{{ part.name }} · {{ part.kind }}</div>
              }
            </details>
          }
        </article>
      }
    </div>
    <footer>
      <span>Saved local runs · One attempt per model and prompt · Drag to rotate both views</span
      ><button (click)="reset()">Reset views</button>
    </footer>
  `,
  styles: [
    `
      :host {
        display: flex;
        flex-direction: column;
        height: 100%;
        padding: 24px;
        gap: 14px;
      }
      .top,
      nav,
      footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .top button,
      footer button {
        color: #4050d6;
        background: #eef0ff;
      }
      h2 {
        font-size: 22px;
      }
      nav {
        justify-content: center;
      }
      [aria-pressed='true'] {
        background: #243042;
        color: white;
      }
      .prompt {
        text-align: center;
      }
      .pair {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 14px;
        min-height: 0;
        flex: 1;
      }
      article {
        position: relative;
        background: radial-gradient(#fff, #e9edf3);
        border-radius: 16px;
        overflow: hidden;
      }
      details {
        position: absolute;
        right: 10px;
        top: 10px;
        background: #ffffffec;
        max-height: 80%;
        max-width: 65%;
        overflow: auto;
        border-radius: 10px;
        padding: 6px 12px;
        font-size: 13px;
      }
      summary {
        cursor: pointer;
        font-weight: 700;
      }
      .info {
        position: absolute;
        top: 14px;
        left: 16px;
        pointer-events: none;
        display: grid;
        gap: 3px;
      }
      span {
        color: #566177;
        font-size: 13px;
      }
      @media (max-width: 700px) {
        :host {
          padding: 10px;
          gap: 6px;
        }
        .pair {
          grid-template-columns: 100%;
          grid-template-rows: 1fr 1fr;
          gap: 6px;
        }
        h2 {
          font-size: 16px;
        }
        button,
        .prompt,
        span {
          font-size: 12px;
        }
        .info {
          font-size: 13px;
          top: 5px;
          left: 8px;
        }
        footer button {
          flex-shrink: 0;
        }
      }
    `,
  ],
})
export class Comparison {
  close = output<void>();
  subjects = ['Rocket', 'Owl', 'Pine tree'];
  samples: Sample[][] = [];
  index = signal(0);
  message = signal('Loading saved models…');
  private canvases = viewChildren<ElementRef<HTMLCanvasElement>>('preview');
  private viewers: ReturnType<typeof mount>[] = [];
  constructor() {
    const destroy = inject(DestroyRef);
    destroy.onDestroy(() => this.viewers.forEach((v) => v.dispose()));
    afterNextRender(async () => {
      try {
        const [{ mount }, data] = await Promise.all([
          import('./viewer'),
          import('./comparison-data').then((m) => m.samples),
        ]);
        if (destroy.destroyed) return;
        for (const el of this.canvases()) this.viewers.push(mount(el.nativeElement));
        this.viewers.forEach((v, i) =>
          v.linkCamera((position) => this.viewers[1 - i].follow(position)),
        );
        this.samples = data;
        this.show(0);
        this.message.set('');
      } catch {
        this.message.set('Could not load comparison. Check WebGL and the saved samples.');
      }
    });
  }
  show(i: number) {
    this.index.set(i);
    this.samples[i].forEach((run, j) => this.viewers[j].update(parseScene(run.scene)));
    this.reset();
  }
  reset() {
    this.viewers.forEach((v) => v.reset());
  }
}
