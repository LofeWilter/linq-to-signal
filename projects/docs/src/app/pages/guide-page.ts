import { Component, computed, effect, input } from '@angular/core';
import { site } from '../data';
import { usePageMeta } from '../shared/page-meta';
import type { PageLink } from '../shared/prose-page';
import { ProsePage } from '../shared/prose-page';
import { NotFound } from './not-found';

@Component({
  selector: 'docs-guide-page',
  imports: [ProsePage, NotFound],
  template: `
    @if (page(); as p) {
      <docs-prose-page [page]="p" eyebrow="Guide" [previous]="previous()" [next]="next()" />
    } @else {
      <docs-not-found />
    }
  `,
})
export class GuidePage {
  readonly slug = input.required<string>();
  private readonly index = computed(() => site.guide.findIndex((g) => g.slug === this.slug()));
  protected readonly page = computed(() => site.guide[this.index()]);
  protected readonly previous = computed(() => this.link(this.index() - 1));
  protected readonly next = computed((): PageLink | undefined =>
    this.index() === site.guide.length - 1
      ? { title: 'Differences from .NET', link: ['/differences'] }
      : this.link(this.index() + 1),
  );

  constructor() {
    const setMeta = usePageMeta();
    effect(() => {
      const p = this.page();
      if (p) setMeta(p.title, p.description);
    });
  }

  private link(i: number): PageLink | undefined {
    const g = site.guide[i];
    return g ? { title: g.title, link: ['/guide', g.slug] } : undefined;
  }
}
