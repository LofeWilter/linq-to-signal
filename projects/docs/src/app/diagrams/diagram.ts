import type { ElementRef } from '@angular/core';
import {
  Component,
  DestroyRef,
  Injector,
  PLATFORM_ID,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { NgTemplateOutlet, isPlatformBrowser } from '@angular/common';
import { buildModel, wiresOf } from './model';
import type { DiagramSpec, Node } from './model';

interface Path {
  readonly from: string;
  readonly to: string;
  readonly d: string;
}

/**
 * An operator diagram: source stacks on the left, the result on the right, wires between them.
 * The model is built on the server too (prerendered pages show the stacks); wires are measured
 * and drawn in the browser.
 */
@Component({
  selector: 'docs-diagram',
  imports: [NgTemplateOutlet],
  templateUrl: './diagram.html',
})
export class Diagram {
  readonly spec = input.required<DiagramSpec>();
  protected readonly model = computed(() => buildModel(this.spec()));
  private readonly wires = computed(() => wiresOf(this.model()));
  protected readonly paths = signal<readonly Path[]>([]);
  protected readonly hot = signal<ReadonlySet<string>>(new Set());
  private readonly root = viewChild.required<ElementRef<HTMLElement>>('root');

  constructor() {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
    const injector = inject(Injector);
    const destroyRef = inject(DestroyRef);
    effect(() => {
      this.model();
      this.hot.set(new Set());
      afterNextRender(() => this.measure(), { injector });
    });
    afterNextRender(() => {
      const observer = new ResizeObserver(() => this.measure());
      observer.observe(this.root().nativeElement);
      void document.fonts?.ready.then(() => this.measure());
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }

  protected enter(id: string): void {
    const related = new Set([id]);
    for (const w of this.wires()) {
      if (w.from === id) related.add(w.to);
      if (w.to === id) related.add(w.from);
    }
    this.hot.set(related);
  }

  protected leave(): void {
    this.hot.set(new Set());
  }

  protected isHot(n: { id: string }): boolean {
    return this.hot().has(n.id);
  }

  protected pathHot(p: Path): boolean {
    const hot = this.hot();
    return hot.has(p.from) && hot.has(p.to);
  }

  protected avatar(n: Node): string {
    return `lts-avatar lts-avatar--${n.category || 5}`;
  }

  private measure(): void {
    const root = this.root().nativeElement;
    const box = root.getBoundingClientRect();
    const at = (id: string) => root.querySelector<HTMLElement>(`[data-node="${CSS.escape(id)}"]`);
    const paths: Path[] = [];
    for (const w of this.wires()) {
      const source = at(w.from);
      const target = at(w.to);
      if (!source || !target) continue;
      const a = source.getBoundingClientRect();
      // Both halves of a pair are reached at the pair's left edge: the first above the middle,
      // the second below it, so no wire crosses the first item.
      const pair = target.closest('.docs-diagram__pair');
      // A key → value entry: the wire ends where the row starts, before the key label.
      const entry = target.closest('.docs-diagram__entry');
      const b = (pair ?? entry ?? target).getBoundingClientRect();
      const share = pair ? (pair.firstElementChild === target ? 0.32 : 0.68) : 0.5;
      const x1 = a.right - box.left;
      const y1 = a.top + a.height / 2 - box.top;
      const x2 = b.left - box.left - (entry ? 8 : 0);
      const y2 =
        b.top + (entry ? b.height / 2 : Math.min(b.height * share, pair ? b.height : 18)) - box.top;
      const mx = (x1 + x2) / 2;
      paths.push({ ...w, d: `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}` });
    }
    this.paths.set(paths);
  }
}
