import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { operatorsOnly, site } from '../data';
import { usePageMeta } from '../shared/page-meta';
import { TrustedHtml } from '../shared/trusted-html';

@Component({
  selector: 'docs-home',
  imports: [RouterLink, TrustedHtml],
  templateUrl: './home.html',
})
export class Home {
  protected readonly code = site.home;
  protected readonly count = operatorsOnly.length;
  protected readonly categories = site.categories
    .map((category) => ({
      category,
      id: category.toLowerCase(),
      count: site.operators.filter((o) => o.category === category).length,
    }))
    .filter((c) => c.count);

  constructor() {
    usePageMeta()(
      '',
      'LINQ-style queries for Angular signals: the names and results you know from System.Linq.',
    );
  }
}
