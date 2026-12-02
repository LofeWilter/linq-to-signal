import { RenderMode } from '@angular/ssr';
import type { ServerRoute } from '@angular/ssr';
import { site } from './data';

/** Every page is prerendered to its own HTML file; unknown paths fall back to the client app (404.html). */
export const serverRoutes: ServerRoute[] = [
  {
    path: 'guide/:slug',
    renderMode: RenderMode.Prerender,
    getPrerenderParams: async () => site.guide.map((g) => ({ slug: g.slug })),
  },
  {
    path: 'operators/:name',
    renderMode: RenderMode.Prerender,
    getPrerenderParams: async () => site.operators.map((o) => ({ name: o.name })),
  },
  { path: '**', renderMode: RenderMode.Client },
  { path: '', renderMode: RenderMode.Prerender },
  { path: 'differences', renderMode: RenderMode.Prerender },
  { path: 'operators', renderMode: RenderMode.Prerender },
  { path: 'playground', renderMode: RenderMode.Prerender },
];
