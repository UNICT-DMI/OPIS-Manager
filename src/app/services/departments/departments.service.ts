import { HttpClient } from '@angular/common/http';
import { inject, Injectable, ResourceRef, Signal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { env } from '@env';
import { CDS } from '@interfaces/cds.interface';
import { Department } from '@interfaces/department.interface';
import { DELAY_API_MS } from '@values/delay-api';
import { UNICT_ID_DEPARTMENT_MAP } from '@values/deps-id-unict';
import { DEPARTMENT_ICONS } from '@values/icons-deps';
import { departmentSlug } from '@utils/strings.utils';
import { ACADEMIC_YEARS, AcademicYear } from '@values/years';
import { delay, map, Observable, of } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class DepartmentsService {
  private readonly BASE_URL = env.api_url + '/v2/dipartimento';
  private readonly _http = inject(HttpClient);

  readonly logoAlreadyAnimated = signal(false);
  readonly selectedYear = signal<AcademicYear>(ACADEMIC_YEARS[ACADEMIC_YEARS.length - 1]);
  readonly currentDepartment = signal<Department | null>(null);

  private departmentsApi(year: AcademicYear): Observable<Department[]> {
    const url = `${this.BASE_URL}?anno_accademico=${year}`;

    return this._http.get<Department[]>(url).pipe(
      map((res) =>
        res.map((respDep) => {
          const nameDep = UNICT_ID_DEPARTMENT_MAP[respDep.unict_id];
          const icon = DEPARTMENT_ICONS[nameDep] ?? DEPARTMENT_ICONS.DEFAULT;

          return {
            ...respDep,
            icon,
          };
        }),
      ),
      delay(DELAY_API_MS),
    );
  }

  private cdsOfDepartmentApi(department: number): Observable<CDS[]> {
    const url = `${this.BASE_URL}/with-id/` + department + '/cds';

    return this._http.get<CDS[]>(url).pipe(delay(DELAY_API_MS));
  }

  getDepartmentByYear(): ResourceRef<Department[] | undefined> {
    return rxResource({
      params: () => this.selectedYear(),
      stream: ({ params }) => this.departmentsApi(params),
    });
  }

  /** Resolves to `null` when no department of that year has the given slug. */
  getDepartmentBySlug(
    params: () => { slug: string; year: AcademicYear } | undefined,
  ): ResourceRef<Department | null | undefined> {
    return rxResource({
      params,
      stream: ({ params }) =>
        this.departmentsApi(params.year).pipe(
          map((deps) => deps.find((dep) => departmentSlug(dep.nome) === params.slug) ?? null),
        ),
    });
  }

  getCdsDepartment(department: Signal<Department | null>): ResourceRef<CDS[] | undefined> {
    return rxResource({
      params: () => department(),
      stream: ({ params }) => {
        if (!params) return of([]);
        return this.cdsOfDepartmentApi(params.id);
      },
    });
  }
}
