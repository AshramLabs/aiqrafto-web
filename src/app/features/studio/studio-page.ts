import { Comparison } from '../../comparison';
import { RouterLink } from '@angular/router';
import { ollamaProvider, smallProvider } from '../../ollama';
import {
  Component,
  ElementRef,
  afterNextRender,
  signal,
  inject,
  viewChild,
  DestroyRef,
  computed,
  input,
} from '@angular/core';
import { surfaceSample, DESIGN_PROVIDER, Design, example, finishes } from '../../design';
import type { mount } from '../../viewer';

@Component({
  selector: 'ui-icon',
  template: '<svg aria-hidden="true"><use [attr.href]="url()"/></svg>',
  styles: [
    ':host,svg{display:block;width:1em;height:1em}svg{fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}',
  ],
})
export class Icon {
  name = input.required<string>();
  url = computed(() => 'icons.svg#' + this.name());
}

type Version = { design: Design; prompt: string; reply: string; steps: string[]; parent: number };
const initial: Version = {
  design: example,
  prompt:
    'Create an abstract knot sculpture in walnut with a smooth, flowing shape and a round base.',
  reply: 'I’ve created a continuous knot in walnut with a smooth finish and a circular pedestal.',
  steps: ['Shaped the continuous knot', 'Added a round base', 'Applied walnut finish'],
  parent: -1,
};
@Component({
  selector: 'app-studio-page',
  imports: [Icon, Comparison, RouterLink],
  templateUrl: './studio-page.html',
  styleUrl: './studio-page.scss',
})
export class StudioPage {
  comparison = viewChild.required<ElementRef<HTMLDialogElement>>('comparison');
  comparing = signal(false);
  compare() {
    this.comparing.set(true);
    this.comparison().nativeElement.showModal();
  }
  mock = inject(DESIGN_PROVIDER);
  local = ollamaProvider;
  small = smallProvider;
  provider = signal(this.local);
  controller?: AbortController;
  switchProvider(name: string) {
    this.provider.set(
      name === this.local.name ? this.local : name === this.small.name ? this.small : this.mock,
    );
    this.error.set('');
    this.pending.set('');
  }
  canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  chat = viewChild.required<ElementRef<HTMLElement>>('chat');
  viewer?: ReturnType<typeof mount>;
  ready = signal(false);
  failed = signal(false);
  versions = signal<Version[]>([initial]);
  index = signal(0);
  design = signal(example);
  draft = signal('');
  busy = signal(false);
  expanded = signal(false);
  history = signal(false);
  pending = signal('');
  status = signal('');
  error = signal('');
  finishes = finishes;
  thread = computed(() => {
    const list: Version[] = [];
    for (let i = this.index(); i >= 0; i = this.versions()[i].parent)
      list.unshift(this.versions()[i]);
    return list;
  });
  constructor() {
    const destroy = inject(DestroyRef);
    destroy.onDestroy(() => {
      this.controller?.abort();
      this.viewer?.dispose();
    });
    afterNextRender(async () => {
      try {
        const { mount } = await import('../../viewer');
        if (destroy.destroyed) return;
        const viewer = mount(this.canvas().nativeElement);
        this.viewer = viewer;
        viewer.update(this.design());
        this.ready.set(true);
        if (location.hash === '#compare') this.compare();
      } catch (e) {
        console.error(e);
        this.failed.set(true);
      }
    });
  }
  scroll() {
    requestAnimationFrame(() => {
      const el = this.chat()?.nativeElement;
      if (el) el.scrollTop = el.scrollHeight;
    });
  }
  restore(i: number) {
    if (this.busy()) return;
    this.index.set(i);
    this.design.set(this.versions()[i].design);
    this.viewer?.update(this.design());
    this.history.set(false);
    this.pending.set('');
    this.error.set('');
    this.scroll();
  }
  onEnter(e: Event) {
    const key = e as KeyboardEvent;
    if (!key.shiftKey && !key.isComposing) {
      key.preventDefault();
      this.send();
    }
  }
  sample = surfaceSample;
  async send(text = this.draft(), change?: Design['finish'] | Design) {
    const prompt = text.trim();
    if (!prompt || this.busy()) return;
    const prev = this.design();
    this.busy.set(true);
    this.error.set('');
    this.pending.set(prompt);
    this.draft.set('');
    this.controller = new AbortController();
    this.status.set(
      !change && this.provider() !== this.mock
        ? 'Generating with ' + this.provider().name + '…'
        : 'Updating design…',
    );
    this.scroll();
    try {
      const steps =
        typeof change === 'string'
          ? [{ label: change + ' finish', design: { ...prev, finish: change } }]
          : change?.parts
            ? change.parts.map((p, i) => ({
                label: p.name,
                design: { ...change, parts: change.parts!.slice(0, i + 1) },
              }))
            : await this.provider().edit(prompt, prev, this.controller.signal);
      for (const step of steps) {
        this.controller.signal.throwIfAborted();
        this.status.set(step.label);
        this.design.set(step.design);
        this.viewer?.update(step.design, steps.at(-1)!.design);
        await new Promise((resolve) => setTimeout(resolve, step.design.parts ? 190 : 480));
      }
      this.controller.signal.throwIfAborted();
      const d = this.design();
      const reply =
        'The ' +
        d.finish.toLowerCase() +
        ' ' +
        d.shape.toLowerCase() +
        ' is now ' +
        d.height +
        ' mm tall' +
        (d.base === 'None'
          ? ' without a base.'
          : ' including the ' + d.base.toLowerCase() + ' base.');
      this.versions.update((v) => [
        ...v,
        { prompt, design: d, reply, steps: steps.map((s) => s.label), parent: this.index() },
      ]);
      this.index.set(this.versions().length - 1);
      this.pending.set('');
    } catch (e) {
      this.design.set(prev);
      this.viewer?.update(prev);
      if (!this.draft()) this.draft.set(prompt);
      this.error.set(
        this.controller.signal.aborted
          ? 'Generation stopped.'
          : e instanceof Error
            ? e.message
            : 'Could not update the design.',
      );
    } finally {
      this.busy.set(false);
      this.scroll();
    }
  }
}
