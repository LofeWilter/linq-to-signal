import { Component } from '@angular/core';
import { site } from '../data';
import { usePageMeta } from '../shared/page-meta';
import { ProsePage } from '../shared/prose-page';

@Component({
  selector: 'docs-differences',
  imports: [ProsePage],
  template: `<docs-prose-page
    [page]="page"
    eyebrow="Reference"
    [previous]="previous"
    [next]="next"
  />`,
})
export class Differences {
  protected readonly page = site.differences;
  protected readonly previous = (() => {
    const last = site.guide.at(-1);
    return last ? { title: last.title, link: ['/guide', last.slug] } : undefined;
  })();
  protected readonly next = { title: 'Operators', link: ['/operators'] };

  constructor() {
    usePageMeta()(this.page.title, this.page.description);
  }
}
