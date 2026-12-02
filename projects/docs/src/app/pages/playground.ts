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
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { operatorsOnly, site } from '../data';
import { caretOffset } from '../playground/caret';
import { applyCompletion, buildSuggestions, completionAt } from '../playground/completion';
import type { Completion, Suggestion } from '../playground/completion';
import { Chain } from '../playground/engine';
import type { RunResult } from '../playground/engine';
import { describe, format } from '../playground/format';
import { MAX_ENTRIES, PRESETS, SHAPES, keyed, sourceCode, template } from '../playground/presets';
import type { Item, Preset, Shape } from '../playground/presets';
import type { Request, Response } from '../playground/protocol';
import { usePageMeta } from '../shared/page-meta';

interface Entry extends Item {
  readonly id: number;
}

interface SavedState {
  /** Missing in links made before Sets, Maps and objects: an array. */
  readonly shape?: Shape;
  readonly entries: readonly string[];
  readonly keys?: readonly string[];
  readonly other: string;
  readonly code: string;
}

const TIMEOUT_MS = 1500;
const SUGGESTIONS = buildSuggestions(operatorsOnly);
const POPUP_WIDTH = 340;
const DEBOUNCE_MS = 250;

const encode = (state: SavedState) =>
  btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(state))))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
const decode = (text: string): SavedState => {
  const bin = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  return JSON.parse(
    new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))),
  ) as SavedState;
};

@Component({
  selector: 'docs-playground',
  templateUrl: './playground.html',
})
export class Playground {
  protected readonly presets = PRESETS;
  protected readonly shapes = SHAPES;
  protected readonly maxEntries = MAX_ENTRIES;
  protected readonly groups = site.categories
    .map((category) => ({
      category,
      operators: operatorsOnly.filter((o) => o.category === category),
    }))
    .filter((g) => g.operators.length);

  protected readonly preset = signal(PRESETS[0]?.name ?? '');
  protected readonly shape = signal<Shape>('array');
  protected readonly keyed = computed(() => keyed(this.shape()));
  protected readonly pipeNote = computed(() => {
    const name = { array: '', set: 'Set', map: 'Map', object: 'plain object' }[this.shape()];
    return name ? ` (for a ${name}, pipe(from(source), …))` : '';
  });
  private nextId = 0;
  protected readonly entries = signal<readonly Entry[]>(this.withIds(PRESETS[0]?.entries ?? []));
  protected readonly other = signal(PRESETS[0]?.other ?? '[]');
  protected readonly code = signal(PRESETS[0]?.code ?? 'from(source)');

  protected readonly run = signal<RunResult>({ steps: [] });
  protected readonly sourceError = signal<string | undefined>(undefined);
  protected readonly otherError = signal<string | undefined>(undefined);
  protected readonly stopped = signal(false);
  protected readonly changedSource = signal<string | undefined>(undefined);
  protected readonly copied = signal<'code' | 'link' | undefined>(undefined);

  protected readonly usesOther = computed(() => /\bother\b/.test(this.code()));
  protected readonly snippet = computed(
    () =>
      `const source = signal(${sourceCode(this.shape(), this.entries())});\n${this.usesOther() ? `const other = signal(${this.other()});\n` : ''}\nconst result = ${this.code()};`,
  );
  protected readonly completion = signal<Completion | undefined>(undefined);
  protected readonly active = signal(0);
  protected readonly popup = signal({ top: 0, left: 0 });
  protected readonly format = format;
  protected readonly describe = describe;

  private readonly editor = viewChild<ElementRef<HTMLTextAreaElement>>('editor');
  private readonly injector = inject(Injector);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private cursor?: number;
  private worker?: Worker;
  private requestId = 0;
  private timer?: ReturnType<typeof setTimeout>;
  private debounce?: ReturnType<typeof setTimeout>;

  constructor() {
    usePageMeta()(
      'Playground',
      'Write a linq-to-signal query on a small array and see the result of every step.',
    );
    // The default example is our own code: run it right away, on the server too, so the page
    // arrives with results. Anything the visitor writes runs in the worker.
    this.run.set(this.runInline());

    if (!this.browser) return;
    // A shared link is applied after hydration, so the server-rendered page still matches.
    afterNextRender(() => {
      const fromHash = this.readHash();
      if (fromHash) this.load(fromHash);
    });
    effect(() => {
      const request = {
        source: sourceCode(this.shape(), this.entries()),
        other: this.other(),
        code: this.code(),
      };
      untracked(() => this.schedule(request));
    });
    inject(DestroyRef).onDestroy(() => this.worker?.terminate());
  }

  // --- source entries --------------------------------------------------------------------------

  protected setPreset(name: string): void {
    const preset = PRESETS.find((p) => p.name === name);
    if (preset) this.load(preset);
  }

  protected setEntry(id: number, code: string): void {
    this.entries.set(this.entries().map((e) => (e.id === id ? { ...e, code } : e)));
  }

  protected setKey(id: number, key: string): void {
    this.entries.set(this.entries().map((e) => (e.id === id ? { ...e, key } : e)));
  }

  /**
   * Array and Set share their items, and so do Map and object. Switching between the two kinds
   * loads the first example of the new shape, since its items and query differ.
   */
  protected setShape(shape: Shape): void {
    if (shape === this.shape()) return;
    if (keyed(shape) === keyed(this.shape())) {
      // Same items and query, so the example name (its + pool and templates) still applies.
      this.shape.set(shape);
      return;
    }
    const preset = PRESETS.find((p) => p.shape === shape);
    if (preset) this.load(preset);
  }

  protected addEntry(): void {
    const list = this.entries();
    if (list.length >= MAX_ENTRIES) return;
    const pool = (PRESETS.find((p) => p.name === this.preset()) ?? this.fallback()).pool;
    const used = new Set(list.map((e) => (keyed(this.shape()) ? e.key : e.code)));
    const next = pool.find((i) => !used.has(keyed(this.shape()) ? i.key : i.code)) ??
      list.at(-1) ?? { key: "'key'", code: '0' };
    this.entries.set([...list, { id: this.nextId++, key: next.key, code: next.code }]);
  }

  protected removeEntry(id: number): void {
    if (this.entries().length <= 1) return;
    this.entries.set(this.entries().filter((e) => e.id !== id));
  }

  // --- code editor -----------------------------------------------------------------------------

  protected remember(event: Event): void {
    this.cursor = (event.target as HTMLTextAreaElement).selectionEnd;
  }

  protected edit(event: Event): void {
    const el = event.target as HTMLTextAreaElement;
    this.code.set(el.value);
    this.suggest(el);
  }

  /** Opens, updates or closes the operator list for the caret position. */
  private suggest(el: HTMLTextAreaElement, force = false): void {
    const caret = el.selectionEnd;
    const next =
      el.selectionStart === caret ? completionAt(el.value, caret, SUGGESTIONS, force) : undefined;
    const previous = this.completion();
    this.completion.set(next);
    if (!next) return;
    // Keep the highlighted item while it still matches.
    const kept = previous?.items[this.active()]?.name;
    const index = next.items.findIndex((s) => s.name === kept);
    this.active.set(Math.max(0, index));
    const at = caretOffset(el, next.from);
    const left = Math.max(0, Math.min(at.left, el.clientWidth - POPUP_WIDTH));
    this.popup.set({ top: at.top + at.height + 2, left });
  }

  protected keydown(event: KeyboardEvent): void {
    const el = event.target as HTMLTextAreaElement;
    if (event.key === ' ' && event.ctrlKey) {
      event.preventDefault();
      this.suggest(el, true);
      return;
    }
    const open = this.completion();
    if (!open) return;
    const count = open.items.length;
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        event.preventDefault();
        const step = event.key === 'ArrowDown' ? 1 : -1;
        this.highlight((this.active() + step + count) % count);
        break;
      }
      case 'Enter':
      case 'Tab': {
        const item = open.items[this.active()];
        if (!item) return;
        event.preventDefault();
        this.accept(item);
        break;
      }
      case 'Escape':
        event.preventDefault();
        this.close();
        break;
      case 'ArrowLeft':
      case 'ArrowRight':
      case 'Home':
      case 'End':
        this.close();
        break;
    }
  }

  protected highlight(index: number): void {
    this.active.set(index);
    document.getElementById(`pg-complete-${index}`)?.scrollIntoView({ block: 'nearest' });
  }

  protected close(): void {
    this.completion.set(undefined);
  }

  protected accept(item: Suggestion): void {
    const open = this.completion();
    const el = this.editor()?.nativeElement;
    if (!open || !el) return;
    const edit = applyCompletion(this.code(), open, item.name, this.args(item.name));
    this.close();
    this.code.set(edit.text);
    // Set the textarea now, so the selection lands in the new text.
    el.value = edit.text;
    el.focus();
    el.setSelectionRange(edit.start, edit.end);
    this.cursor = edit.end;
  }

  /** Inserts `.op(args)` on a new line after the line with the cursor (or at the end) and selects the arguments. */
  protected insert(select: HTMLSelectElement): void {
    const op = select.value;
    select.value = '';
    if (!op) return;
    const args = this.args(op);
    const text = this.code();
    const from = Math.min(this.cursor ?? text.length, text.length);
    let at = text.indexOf('\n', from);
    if (at < 0) at = text.trimEnd().length;
    if (text[at - 1] === ';') at--;
    const call = `\n  .${op}(`;
    const next = `${text.slice(0, at)}${call}${args})${text.slice(at)}`;
    this.code.set(next);
    const start = at + call.length;
    this.cursor = start + args.length + 1;
    afterNextRender(
      () => {
        const el = this.editor()?.nativeElement;
        el?.focus();
        el?.setSelectionRange(start, start + args.length);
      },
      { injector: this.injector },
    );
  }

  // --- actions ---------------------------------------------------------------------------------

  protected change(): void {
    this.post({ id: ++this.requestId, kind: 'change' });
  }

  protected async copy(what: 'code' | 'link'): Promise<void> {
    const text = what === 'code' ? this.snippet() : location.href;
    try {
      await navigator.clipboard.writeText(text);
      this.copied.set(what);
      setTimeout(() => this.copied.set(undefined), 1500);
    } catch {
      prompt('Copy this:', text);
    }
  }

  protected input(event: Event): string {
    return (event.target as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement).value;
  }

  // --- running ---------------------------------------------------------------------------------

  private runInline(): RunResult {
    try {
      const parse = (code: string) =>
        new Function(`"use strict"; return (${code}\n);`)() as unknown[];
      return new Chain(
        parse(sourceCode(this.shape(), this.entries())),
        parse(this.other()),
        this.code(),
      ).results();
    } catch {
      return { steps: [] };
    }
  }

  private schedule(request: Omit<Extract<Request, { kind: 'run' }>, 'id' | 'kind'>): void {
    clearTimeout(this.debounce);
    this.debounce = setTimeout(() => {
      this.writeHash();
      this.post({ id: ++this.requestId, kind: 'run', ...request });
    }, DEBOUNCE_MS);
  }

  private post(request: Request): void {
    this.worker ??= this.createWorker();
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      // No answer: the code is stuck. Start over with a fresh worker.
      this.worker?.terminate();
      this.worker = undefined;
      this.stopped.set(true);
      this.run.set({ steps: [] });
    }, TIMEOUT_MS);
    this.worker.postMessage(request);
  }

  private createWorker(): Worker {
    const worker = new Worker(new URL('../playground/playground.worker', import.meta.url), {
      type: 'module',
    });
    worker.addEventListener('message', ({ data }: MessageEvent<Response>) => {
      if (data.id !== this.requestId) return;
      clearTimeout(this.timer);
      this.stopped.set(false);
      this.run.set(data.run ?? { steps: [] });
      this.sourceError.set(data.sourceError);
      this.otherError.set(data.otherError);
      const changed = data.run?.steps.some((s) => s.ok && s.changed !== undefined) ?? false;
      this.changedSource.set(
        changed && data.source !== undefined ? format(data.source) : undefined,
      );
    });
    return worker;
  }

  // --- state -----------------------------------------------------------------------------------

  /** Starting arguments for `op`, in the words of the current example data. */
  private args(op: string): string {
    const preset = PRESETS.find((p) => p.name === this.preset()) ?? this.fallback();
    return template(op, preset.vars);
  }

  /** The first example of the current shape, for a custom source. */
  private fallback(): Preset {
    return (PRESETS.find((p) => p.shape === this.shape()) ?? PRESETS[0]) as Preset;
  }

  private load(state: SavedState | Preset): void {
    this.preset.set('name' in state ? state.name : '');
    this.shape.set(state.shape ?? 'array');
    const items: readonly Item[] =
      'name' in state
        ? state.entries
        : state.entries.map((code, i) => ({ code, key: state.keys?.[i] }));
    this.entries.set(this.withIds(items.slice(0, MAX_ENTRIES)));
    this.other.set(state.other);
    this.code.set(state.code);
    this.cursor = undefined;
  }

  private withIds(items: readonly Item[]): Entry[] {
    return items.map((item) => ({ id: this.nextId++, key: item.key, code: item.code }));
  }

  private state(): SavedState {
    const entries = this.entries();
    return {
      ...(this.shape() === 'array' ? {} : { shape: this.shape() }),
      entries: entries.map((e) => e.code),
      ...(keyed(this.shape()) ? { keys: entries.map((e) => e.key ?? "''") } : {}),
      other: this.other(),
      code: this.code(),
    };
  }

  private readHash(): SavedState | undefined {
    const hash = location.hash.slice(1);
    const people = PRESETS[0];
    const op = /^op=(\w+)$/.exec(hash)?.[1];
    if (op && people) {
      // thenBy needs an orderBy before it.
      const before = op.startsWith('thenBy') ? `\n  .orderBy((p) => p.team)` : '';
      return {
        entries: people.entries.map((e) => e.code),
        other: people.other,
        code: `from(source)${before}\n  .${op}(${template(op, people.vars)})`,
      };
    }
    const saved = /^s=([\w-]+)$/.exec(hash)?.[1];
    if (!saved) return undefined;
    try {
      const state = decode(saved);
      const shapeOk = state.shape === undefined || SHAPES.some((s) => s.shape === state.shape);
      return shapeOk &&
        Array.isArray(state.entries) &&
        state.entries.length &&
        typeof state.code === 'string'
        ? state
        : undefined;
    } catch {
      return undefined;
    }
  }

  private writeHash(): void {
    const people = PRESETS[0];
    const state = encode(this.state());
    const isDefault =
      people &&
      state ===
        encode({
          entries: people.entries.map((e) => e.code),
          other: people.other,
          code: people.code,
        });
    if (isDefault && !location.hash) return;
    history.replaceState(history.state, '', `${location.pathname}${location.search}#s=${state}`);
  }
}
