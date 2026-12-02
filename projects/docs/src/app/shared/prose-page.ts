import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Page } from '../data';
import { InternalLinks } from './internal-links';
import { TrustedHtml } from './trusted-html';

export interface PageLink {
  readonly title: string;
  readonly link: readonly string[];
}

/** A markdown page with an "On this page" list and previous / next links. */
@Component({
  selector: 'docs-prose-page',
  imports: [RouterLink, InternalLinks, TrustedHtml],
  template: `
    <div class="page-grid">
      <article class="page">
        <p class="eyebrow">{{ eyebrow() }}</p>
        <h1 class="t-h1 page__title" [innerHTML]="page().titleHtml | trusted"></h1>
        <div class="prose" docsInternalLinks [innerHTML]="page().html | trusted"></div>
        @if (previous() || next()) {
          <nav class="pager" aria-label="Pages">
            @if (previous(); as p) {
              <a class="pager__link" [routerLink]="p.link"><span>Previous</span>{{ p.title }}</a>
            }
            @if (next(); as n) {
              <a class="pager__link pager__link--next" [routerLink]="n.link"
                ><span>Next</span>{{ n.title }}</a
              >
            }
          </nav>
        }
      </article>
      @if (toc().length > 1) {
        <aside class="toc" aria-label="On this page">
          <p class="sidebar__label">On this page</p>
          @for (h of toc(); track h.id) {
            <a [routerLink]="[]" [fragment]="h.id" [class.toc__sub]="h.depth === 3">{{ h.text }}</a>
          }
        </aside>
      }
    </div>
  `,
})
export class ProsePage {
  readonly page = input.required<Page>();
  readonly eyebrow = input('');
  readonly previous = input<PageLink | undefined>();
  readonly next = input<PageLink | undefined>();
  protected toc = () => this.page().headings.filter((h) => h.depth === 2);
}
