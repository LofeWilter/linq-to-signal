import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { usePageMeta } from '../shared/page-meta';

@Component({
  selector: 'docs-not-found',
  imports: [RouterLink],
  template: `
    <article class="page">
      <p class="eyebrow">404</p>
      <h1 class="t-h1 page__title">Page not found</h1>
      <p>
        This page does not exist. If you followed a link to an operator, it may have been renamed.
      </p>
      <p class="actions">
        <a class="lts-button lts-button--primary" routerLink="/operators">Browse operators</a>
        <a class="lts-button" routerLink="/">Home</a>
      </p>
    </article>
  `,
})
export class NotFound {
  constructor() {
    usePageMeta()('Page not found');
  }
}
