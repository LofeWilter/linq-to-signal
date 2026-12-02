import { Directive, inject } from '@angular/core';
import { Router } from '@angular/router';

/**
 * Routes clicks on links inside generated HTML through the router instead of reloading the page.
 * Generated links are relative to the base href (`operators/where`), so they work under any path.
 */
@Directive({
  selector: '[docsInternalLinks]',
  host: { '(click)': 'onClick($event)' },
})
export class InternalLinks {
  private readonly router = inject(Router);

  onClick(event: MouseEvent): void {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return;
    const link = (event.target as Element | null)?.closest('a');
    const href = link?.getAttribute('href');
    if (!href || link?.target || /^[a-z]+:|^\/\/|^#/i.test(href)) return;
    event.preventDefault();
    void this.router.navigateByUrl(`/${href.replace(/^\//, '')}`);
  }
}
