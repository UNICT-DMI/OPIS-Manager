import { DocenteAvatar } from '@shared-ui/docente-avatar/docente-avatar';
import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Docente } from '@interfaces/docente.interface';
import { AnalyticsService } from '@services/analytics/analytics.service';
import { DocentiService } from '@services/docenti/docenti.service';
import { Loader } from '@shared-ui/loader/loader';
import { searchDocenti, toSearchable } from '@utils/docente-search.utils';
import { map } from 'rxjs';

const PAGE_SIZE = 60;

@Component({
  selector: 'opis-docenti',
  imports: [DocenteAvatar, RouterLink, Loader],
  templateUrl: './docenti.html',
  styleUrl: './docenti.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocentiPageComponent {
  private readonly _route = inject(ActivatedRoute);
  private readonly _router = inject(Router);
  private readonly _analytics = inject(AnalyticsService);

  protected readonly docenti = inject(DocentiService).getDocenti();
  private readonly _urlQuery = toSignal(
    this._route.queryParamMap.pipe(map((params) => params.get('q') ?? '')),
    { initialValue: '' },
  );

  // Follows the URL (e.g. the navbar link clearing `q`) and is overwritten while typing.
  protected readonly query = linkedSignal(() => this._urlQuery());
  protected readonly visibleCount = linkedSignal({
    source: this.query,
    computation: () => PAGE_SIZE,
  });

  private readonly _searchable = computed(() =>
    toSearchable(this.docenti.hasValue() ? this.docenti.value() : []),
  );
  protected readonly results = computed(() => searchDocenti(this._searchable(), this.query()));
  protected readonly visibleResults = computed(() => this.results().slice(0, this.visibleCount()));

  protected onSearch(value: string): void {
    this.query.set(value);
    this._router.navigate([], {
      relativeTo: this._route,
      // untrimmed, otherwise the URL echo would strip the space the user just typed
      queryParams: { q: value || null },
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
