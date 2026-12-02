import { inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';

/** Sets the document title and description. Call from a component's constructor or an effect. */
export function usePageMeta(): (title: string, description?: string) => void {
  const titleService = inject(Title);
  const meta = inject(Meta);
  return (title, description) => {
    titleService.setTitle(title ? `${title} · linq-to-signal` : 'linq-to-signal');
    if (description) meta.updateTag({ name: 'description', content: description });
  };
}
