import { HttpClient } from '@angular/common/http';
import {
  computed,
  EnvironmentInjector,
  inject,
  Injectable,
  ResourceRef,
  runInInjectionContext,
  Signal,
  untracked,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { env } from '@env';
import { MeansPerYear } from '@c_types/means-graph.type';
import { CDS } from '@interfaces/cds.interface';
import { GraphMapper } from '@mappers/graph.mapper';
import { Docente, DocenteDetail } from '@interfaces/docente.interface';
import { SchedaOpis } from '@interfaces/opis-record.interface';
import { Teaching } from '@interfaces/teaching.interface';
import { GraphService } from '@services/graph/graph.service';
import { QuestionService } from '@services/questions/questions.service';
import { catchError, forkJoin, map, Observable, of, shareReplay, throwError } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class DocentiService {
  private readonly BASE_URL = env.api_url + '/v2/docenti';
  private readonly _http = inject(HttpClient);
  private readonly _injector = inject(EnvironmentInjector);
  private readonly _questions = inject(QuestionService);
  private readonly _graphService = inject(GraphService);

  private _docenti?: ResourceRef<Docente[] | undefined>;

  /** CdS data by unict_id, shared by every teacher page of the session. */
  private readonly _cdsYears = new Map<string, Observable<CdsYear[]>>();

  /**
   * Full teacher list, fetched on first use and kept for the whole session.
   * Created in the root injector so it outlives the page that asked for it.
   */
  getDocenti(): ResourceRef<Docente[] | undefined> {
    this._docenti ??= runInInjectionContext(this._injector, () =>
      rxResource({ stream: () => this._http.get<Docente[]>(this.BASE_URL) }),
    );
    return this._docenti;
  }

  /**
   * Teachers by each raw spelling of their name in `insegnamento.docente`: an exact match
   * gives the teacher page of a course. Reading it starts loading the list; it stays empty
   * until the list loads, and when it fails.
   */
  readonly docentiByVariant = computed<ReadonlyMap<string, Docente>>(() => {
    // untracked: the list resource must not be created inside this computed's reactive context
    const docenti = untracked(() => this.getDocenti());
    const byVariant = new Map<string, Docente>();
    if (!docenti.hasValue()) return byVariant;
    for (const docente of docenti.value() ?? []) {
      for (const variant of docente.varianti) byVariant.set(variant, docente);
    }
    return byVariant;
  });

  getDocente(id: Signal<string | null>): ResourceRef<DocenteDetail | null | undefined> {
    return rxResource({
      params: id,
      stream: ({ params }) => {
        if (!params) return of(null);
        return this._http.get<DocenteDetail>(
          `${this.BASE_URL}/${encodeURIComponent(params)}/insegnamenti`,
        );
      },
    });
  }

  /**
   * Every CdS (per academic year, by its row id) the teacher taught in: its V1/V2/V3 means,
   * computed like the department page does, and its courses for the colour scale.
   */
  getCdsYears(unictIds: Signal<string>): ResourceRef<Record<number, CdsYear> | undefined> {
    return rxResource({
      params: unictIds,
      stream: ({ params }) => {
        const ids = params.split(',').filter(Boolean);
        if (!ids.length) return of({});
        return forkJoin(ids.map((id) => this.cdsYears(id))).pipe(
          map((lists) => Object.fromEntries(lists.flat().map((cds) => [cds.id, cds]))),
        );
      },
    });
  }

  /** Teacher's own V1/V2/V3 means per year. Needs the question weights already loaded. */
  meansOf(schede: SchedaOpis[]): MeansPerYear {
    return this._graphService.computeMeansPerYear(GraphMapper.groupByYear(schede, (s) => s));
  }

  /** V1/V2/V3 values of each scheda. Needs the question weights already loaded. */
  valuesOf(schede: SchedaOpis[]): number[][] {
    return this._graphService.elaborateFormulaFor(schede)[1];
  }

  private cdsYears(unictId: string): Observable<CdsYear[]> {
    let cached = this._cdsYears.get(unictId);
    if (!cached) {
      cached = this.fetchCdsYears(unictId).pipe(
        // a failed request is not cached, so "Riprova" asks again
        catchError((error: unknown) => {
          this._cdsYears.delete(unictId);
          return throwError(() => error);
        }),
        shareReplay(1),
      );
      this._cdsYears.set(unictId, cached);
    }
    return cached;
  }

  private fetchCdsYears(unictId: string): Observable<CdsYear[]> {
    // The means read the question weights, so they are fetched alongside the CdS data.
    return forkJoin([
      this._http.get<CDS[]>(`${env.api_url}/v2/cds/coarse/${unictId}/schedeopis`),
      this._questions.loadQuestionsWeights(),
    ]).pipe(
      map(([cdsList]) =>
        cdsList.map((cds) => {
          const teachings = (cds.insegnamenti ?? []).filter((t) => t.schedeopis?.domande != null);
          const [means] = this._graphService.elaborateFormulaFor(
            teachings.map((t) => t.schedeopis),
          );
          return { id: cds.id, means, teachings };
        }),
      ),
    );
  }
}

export interface CdsYear {
  id: number;
  means: number[];
  teachings: Teaching[];
}
