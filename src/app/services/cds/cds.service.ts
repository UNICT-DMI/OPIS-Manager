import { HttpClient, HttpHeaders } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MeansPerYear } from '@c_types/means-graph.type';
import { env } from '@env';
import { AllCdsInfoResp, CDS } from '@interfaces/cds.interface';
import { SchedaOpis } from '@interfaces/opis-record.interface';
import { Teaching } from '@interfaces/teaching.interface';
import { GraphMapper } from '@mappers/graph.mapper';
import { GraphService } from '@services/graph/graph.service';
import { QuestionService } from '@services/questions/questions.service';
import { NO_SELECTION_CDS_ID } from '@values/no-choice-cds';
import { AcademicYear } from '@values/years';
import { forkJoin, map, Observable, throwError } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class CdsService {
  private readonly BASE_URL = env.api_url + '/v2/cds';
  private readonly _http = inject(HttpClient);
  private readonly _graphService = inject(GraphService);
  private readonly _questions = inject(QuestionService);

  readonly cdsSelected = signal<CDS | null>(null);
  readonly isLoading = computed(
    () => this.getInfoCds.isLoading() || this._graphService.manageGraphSelection.isLoading(),
  );

  /**
   * Extracts valid SchedaOpis from a CDS list.
   * Each CDS in the /coarse response represents one academic year,
   * and each teaching has a single schedeopis (or null) for that year.
   */
  private extractValidSchedeOpis(cdsList: CDS[]): SchedaOpis[] {
    return cdsList
      .flatMap((cds) => cds.insegnamenti)
      .map((insegnamento) => insegnamento.schedeopis)
      .filter((scheda): scheda is SchedaOpis => scheda?.domande != null);
  }

  private computeCdsMeans(cdsList: CDS[]): MeansPerYear {
    const cdsSchede = this.extractValidSchedeOpis(cdsList);
    const schedeByYears = GraphMapper.groupByYear(cdsSchede, (scheda) => scheda);

    return this._graphService.computeMeansPerYear(schedeByYears);
  }

  private teachingCdsApi(cds: number): Observable<Teaching[]> {
    const url = `${this.BASE_URL}/with-id/${cds}/insegnamenti`;

    return this._http.get<Teaching[]>(url).pipe(
      map((teachings) => {
        if (!teachings?.length) throw new Error('Nessun insegnamento trovato');
        return teachings;
      }),
    );
  }

  private cdsCoarseApi(unictCdsId: number): Observable<CDS[]> {
    const url = `${this.BASE_URL}/coarse/${unictCdsId}/schedeopis`;

    return this._http.get<CDS[]>(url).pipe(
      map((rawCourse) => {
        if (!rawCourse?.length) throw new Error('Schede OPIS non trovate');
        return rawCourse;
      }),
    );
  }

  private buildTeachingsByYear(cdsList: CDS[]): Partial<Record<AcademicYear, Teaching[]>> {
    const result: Partial<Record<AcademicYear, Teaching[]>> = {};
    for (const cds of cdsList) {
      result[cds.anno_accademico as AcademicYear] = cds.insegnamenti ?? [];
    }
    return result;
  }

  readonly getInfoCds = rxResource<AllCdsInfoResp, CDS | undefined>({
    params: () => {
      const cds = this.cdsSelected();
      return cds && cds.id !== NO_SELECTION_CDS_ID ? cds : undefined;
    },
    stream: ({ params }) => {
      if (!params.id || !params.unict_id) {
        return throwError(() => new Error('Id or Unict_id missing!'));
      }

      // computeCdsMeans reads the question weights, so wait for them too (cached after the first call).
      return forkJoin([
        this.teachingCdsApi(params.id),
        this.cdsCoarseApi(params.unict_id),
        this._questions.loadQuestionsWeights(),
      ]).pipe(
        map(([teachings, rawCds]) => ({
          teachings,
          courses: this.computeCdsMeans(rawCds),
          teachingsByYear: this.buildTeachingsByYear(rawCds),
        })),
      );
    },
  });

  updateCDS(cds: CDS, token: string): Observable<unknown> {
    const url = new URL(`${this.BASE_URL}/with-id/${cds.id}`);
    url.searchParams.set('scostamento_numerosita', String(cds.scostamento_numerosita));
    url.searchParams.set('scostamento_media', String(cds.scostamento_media));

    const headers = new HttpHeaders({ Authorization: token });

    return this._http.put(url.toString(), {}, { headers });
  }
}
