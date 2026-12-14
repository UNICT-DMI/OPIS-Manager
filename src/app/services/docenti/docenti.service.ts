import { HttpClient } from '@angular/common/http';
import {
  EnvironmentInjector,
  inject,
  Injectable,
  ResourceRef,
  runInInjectionContext,
  Signal,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { env } from '@env';
import { Docente, DocenteDetail } from '@interfaces/docente.interface';
import { of } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class DocentiService {
  private readonly BASE_URL = env.api_url + '/v2/docenti';
  private readonly _http = inject(HttpClient);
  private readonly _injector = inject(EnvironmentInjector);

  private _docenti?: ResourceRef<Docente[] | undefined>;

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
}
