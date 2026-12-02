import { Pipe, inject } from '@angular/core';
import type { PipeTransform } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import type { SafeHtml } from '@angular/platform-browser';

/** Marks build-time HTML from scripts/site-content.mjs as trusted. Never use it on user input. */
@Pipe({ name: 'trusted' })
export class TrustedHtml implements PipeTransform {
  private readonly sanitizer = inject(DomSanitizer);

  transform(html: string): SafeHtml {
    return this.sanitizer.bypassSecurityTrustHtml(html);
  }
}
