import { Component, DOCUMENT, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ViewportScroller } from '@angular/common';
import { site } from './data';
import { ThemeService } from './shared/theme';

@Component({
  selector: 'docs-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app.html',
})
export class App {
  protected readonly theme = inject(ThemeService);
  protected readonly menuOpen = signal(false);
  protected readonly guide = site.guide;
  protected readonly groups = site.categories.map((category) => ({
    category,
    operators: site.operators.filter((o) => o.category === category),
  }));

  private readonly document = inject(DOCUMENT);

  protected skipToContent(event: Event): void {
    event.preventDefault();
    this.document.getElementById('main')?.focus();
  }

  constructor() {
    // Anchor links land below the sticky header (the router ignores CSS scroll-padding).
    inject(ViewportScroller).setOffset([0, 80]);
    inject(Router).events.subscribe((e) => {
      if (e instanceof NavigationEnd) this.menuOpen.set(false);
    });
  }
}
