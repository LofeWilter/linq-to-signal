import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { operatorsOnly, site, SOURCES } from '../data';
import { usePageMeta } from '../shared/page-meta';
import { TrustedHtml } from '../shared/trusted-html';

@Component({
  selector: 'docs-operators-index',
  imports: [RouterLink, TrustedHtml],
  template: `
    <article class="page page--wide">
      <p class="eyebrow">Reference</p>
      <h1 class="t-h1 page__title">Operators</h1>
      <p class="lead">
        {{ count }} operators in {{ categoryCount }} categories, plus
        <a class="lts-link" routerLink="/operators/from">from</a> and
        <a class="lts-link" routerLink="/operators/querySignal">querySignal</a>, which start a
        query. Most operators are both a method on a query (<code class="lts-inline-code"
          >from(source).where(...)</code
        >) and a pipeable function (<code class="lts-inline-code">pipe(source, where(...))</code>).
        <code class="lts-inline-code">thenBy</code> and
        <code class="lts-inline-code">thenByDescending</code> are methods only;
        <code class="lts-inline-code">sortBy</code> is their pipeable form.
      </p>
      <nav class="category-jump" aria-label="Categories">
        @for (g of groups; track g.category) {
          <a [routerLink]="[]" [fragment]="g.id"
            >{{ g.category }} <span>{{ g.operators.length }}</span></a
          >
        }
      </nav>
      @for (g of groups; track g.category) {
        <section class="op-section">
          <h2 class="t-h2" [id]="g.id">{{ g.category }}</h2>
          <div class="op-grid">
            @for (op of g.operators; track op.name) {
              <a class="op-tile" [routerLink]="['/operators', op.name]">
                <span class="op-tile__head">
                  <span class="op-tile__name">{{ op.name }}</span>
                  @if (op.same) {
                    <span class="lts-chip lts-chip--same">Same as .NET</span>
                  } @else {
                    <span class="lts-chip lts-chip--differ">Differs from .NET</span>
                  }
                </span>
                <span class="op-tile__linq">LINQ · {{ op.linq.join(', ') }}</span>
                <span class="op-tile__summary" [innerHTML]="op.summaryHtml | trusted"></span>
              </a>
            }
          </div>
        </section>
      }
    </article>
  `,
})
export class OperatorsIndex {
  protected readonly count = operatorsOnly.length;
  protected readonly groups = site.categories
    .map((category) => ({
      category,
      id: category.toLowerCase(),
      operators: site.operators.filter((o) => o.category === category),
    }))
    .filter((g) => g.operators.length);
  protected readonly categoryCount = this.groups.filter((g) => g.category !== SOURCES).length;

  constructor() {
    usePageMeta()(
      'Operators',
      `${this.count} LINQ-style operators for Angular signals, by category.`,
    );
  }
}
