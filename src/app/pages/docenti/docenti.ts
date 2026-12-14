import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Docente } from '@interfaces/docente.interface';
import { AnalyticsService } from '@services/analytics/analytics.service';
import { DocentiService } from '@services/docenti/docenti.service';
import { Loader } from '@shared-ui/loader/loader';
import { searchDocenti } from '@utils/docente-search.utils';

const PAGE_SIZE = 60;

@Component({
  selector: 'opis-docenti',
  imports: [RouterLink, Loader],
  templateUrl: './docenti.html',
  styleUrl: './docenti.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocentiPageComponent {
  private readonly _route = inject(ActivatedRoute);
  private readonly _router = inject(Router);
  private readonly _analytics = inject(AnalyticsService);

  protected readonly docenti = inject(DocentiService).getDocenti();
  protected readonly query = signal(this._route.snapshot.queryParamMap.get('q') ?? '');
  protected readonly visibleCount = signal(PAGE_SIZE);

  protected readonly results = computed(() =>
    searchDocenti(this.docenti.hasValue() ? this.docenti.value() : [], this.query()),
  );
  protected readonly visibleResults = computed(() => this.results().slice(0, this.visibleCount()));

  protected onSearch(value: string): void {
    this.query.set(value);
    this.visibleCount.set(PAGE_SIZE);
    this._router.navigate([], {
      relativeTo: this._route,
      queryParams: { q: value.trim() || null },
      replaceUrl: true,
    });
  }

  protected showMore(): void {
    this.visibleCount.update((count) => count + PAGE_SIZE);
  }

  protected yearRange(docente: Docente): string {
    const first = docente.anni[0];
    const last = docente.anni[docente.anni.length - 1];
    if (!first) return '';
    return first === last ? first : `dal ${first} al ${last}`;
  }

  protected trackSelection(docente: Docente): void {
    this._analytics.trackEvent('select_docente', {
      docente_id: docente.id,
      search_query: this.query(),
    });
  }
}
