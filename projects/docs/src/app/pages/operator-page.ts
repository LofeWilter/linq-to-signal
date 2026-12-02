import { Component, computed, effect, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { site } from '../data';
import { Diagram } from '../diagrams/diagram';
import { diagrams } from '../diagrams/specs';
import type { SiteOperator } from '../data';
import { InternalLinks } from '../shared/internal-links';
import { usePageMeta } from '../shared/page-meta';
import { TrustedHtml } from '../shared/trusted-html';
import { NotFound } from './not-found';

type Form = 'fluent' | 'pipe';

@Component({
  selector: 'docs-operator-page',
  imports: [RouterLink, InternalLinks, TrustedHtml, NotFound, Diagram],
  templateUrl: './operator-page.html',
})
export class OperatorPage {
  readonly name = input.required<string>();
  private readonly index = computed(() => site.operators.findIndex((o) => o.name === this.name()));
  protected readonly op = computed<SiteOperator | undefined>(() => site.operators[this.index()]);
  protected readonly previous = computed(() => site.operators[this.index() - 1]);
  protected readonly next = computed(() => site.operators[this.index() + 1]);
  protected readonly related = computed(() => {
    const op = this.op();
    return op ? site.operators.filter((o) => o.category === op.category && o.name !== op.name) : [];
  });
  protected readonly diagram = computed(() => diagrams[this.name()]);
  protected readonly form = signal<Form>('fluent');
  protected readonly examples = computed(() => {
    const op = this.op();
    if (!op) return [];
    return this.form() === 'pipe' && op.pipeExamples.length ? op.pipeExamples : op.fluentExamples;
  });
  protected readonly signatures = computed(() => {
    const op = this.op();
    if (!op) return [];
    return this.form() === 'pipe' && op.pipeSignatures.length
      ? op.pipeSignatures
      : op.fluentSignatures;
  });

  constructor() {
    const setMeta = usePageMeta();
    effect(() => {
      const op = this.op();
      if (op) setMeta(op.name, `${op.name} (LINQ ${op.linq.join(', ')}): ${op.summary}`);
    });
  }
}
