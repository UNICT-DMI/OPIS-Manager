import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Department } from '@interfaces/department.interface';
import { exampleCDS } from '@mocks/cds-mock';
import { exampleDepartment } from '@mocks/department-mock';
import { DepartmentsService } from './departments.service';
import { env } from '@env';
import { UNICT_ID_DEPARTMENT_MAP } from '@values/deps-id-unict';
import { DEPARTMENT_ICONS } from '@values/icons-deps';

vi.mock('@values/delay-api', () => ({ DELAY_API_MS: 0 }));

const BASE_URL = env.api_url + '/v2/dipartimento';

const tick = async (times = 2): Promise<void> => {
  for (let i = 0; i < times; i++) {
    TestBed.tick();
    await Promise.resolve();
  }
};

describe('DepartmentsService', () => {
  let service: DepartmentsService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(DepartmentsService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  describe('signals', () => {
    it.each([
      ['logoAlreadyAnimated', false],
      ['selectedYear', '2024/2025'],
    ])('[SIGNAL]: %s has correct initial value', (key, expected) => {
      const signalFn = service[key as keyof DepartmentsService] as () => unknown;
      expect(signalFn()).toBe(expected);
    });
  });

  describe('getDepartmentByYear', () => {
    it('[GET_DEPARTMENT_BY_YEAR]: Maps department with correct icon', async () => {
      const resource = TestBed.runInInjectionContext(() => service.getDepartmentByYear());
      await tick();

      httpMock.expectOne(`${BASE_URL}?anno_accademico=2024/2025`).flush([exampleDepartment]);

      await vi.waitFor(async () => {
        TestBed.tick();
        await Promise.resolve();
        const expectedIcon = DEPARTMENT_ICONS[UNICT_ID_DEPARTMENT_MAP[exampleDepartment.unict_id]];
        expect(resource.value()).toEqual([{ ...exampleDepartment, icon: expectedIcon }]);
      });
    });

    it('[GET_DEPARTMENT_BY_YEAR]: Uses DEFAULT icon if unict_id is not in map', async () => {
      const resource = TestBed.runInInjectionContext(() => service.getDepartmentByYear());
      await tick();

      httpMock
        .expectOne(`${BASE_URL}?anno_accademico=2024/2025`)
        .flush([{ ...exampleDepartment, unict_id: 999 }]);

      await vi.waitFor(async () => {
        TestBed.tick();
        await Promise.resolve();
        expect(resource.value()?.[0].icon).toBe(DEPARTMENT_ICONS.DEFAULT);
      });
    });

    it('[GET_DEPARTMENT_BY_YEAR]: Refetches on selectedYear change', async () => {
      const resource = TestBed.runInInjectionContext(() => service.getDepartmentByYear());
      await tick();

      httpMock.expectOne(`${BASE_URL}?anno_accademico=2024/2025`).flush([]);
      await tick();

      service.selectedYear.set('2019/2020');
      await tick();
      httpMock.expectOne(`${BASE_URL}?anno_accademico=2019/2020`).flush([exampleDepartment]);

      await vi.waitFor(async () => {
        TestBed.tick();
        await Promise.resolve();
        expect(resource.value()).toHaveLength(1);
      });
    });
  });

  describe('getDepartmentBySlug', () => {
    const slugOf = 'agricoltura_alimentazione_e_ambiente';

    it('[GET_DEPARTMENT_BY_SLUG]: Returns the department of that year matching the slug', async () => {
      const resource = TestBed.runInInjectionContext(() =>
        service.getDepartmentBySlug(() => ({ slug: slugOf, year: '2020/2021' })),
      );
      await tick();

      httpMock
        .expectOne(`${BASE_URL}?anno_accademico=2020/2021`)
        .flush([{ ...exampleDepartment, id: 1, nome: 'Altro' }, exampleDepartment]);

      await vi.waitFor(async () => {
        TestBed.tick();
        await Promise.resolve();
        expect(resource.value()?.id).toBe(exampleDepartment.id);
        expect(resource.value()?.icon).toBeDefined();
      });
    });

    it('[GET_DEPARTMENT_BY_SLUG]: Returns null when no department matches', async () => {
      const resource = TestBed.runInInjectionContext(() =>
        service.getDepartmentBySlug(() => ({ slug: 'unknown', year: '2024/2025' })),
      );
      await tick();

      httpMock.expectOne(`${BASE_URL}?anno_accademico=2024/2025`).flush([exampleDepartment]);

      await vi.waitFor(async () => {
        TestBed.tick();
        await Promise.resolve();
        expect(resource.status()).toBe('resolved');
        expect(resource.value()).toBeNull();
      });
    });

    it('[GET_DEPARTMENT_BY_SLUG]: Stays idle without params', async () => {
      const resource = TestBed.runInInjectionContext(() =>
        service.getDepartmentBySlug(() => undefined),
      );
      await tick();

      httpMock.expectNone(() => true);
      expect(resource.status()).toBe('idle');
    });
  });

  describe('getCdsDepartment', () => {
    it('[GET_CDS_DEPARTMENT]: Returns [] without http call if department is null', async () => {
      const dep = signal<Department | null>(null);
      const resource = TestBed.runInInjectionContext(() => service.getCdsDepartment(dep));
      await tick();

      httpMock.expectNone(`${BASE_URL}/with-id/${exampleDepartment.id}/cds`);
      expect(resource.value()).toEqual([]);
    });

    it('[GET_CDS_DEPARTMENT]: Fetches CDS when department is set', async () => {
      const dep = signal<Department | null>(exampleDepartment);
      const resource = TestBed.runInInjectionContext(() => service.getCdsDepartment(dep));
      await tick();

      httpMock.expectOne(`${BASE_URL}/with-id/${exampleDepartment.id}/cds`).flush([exampleCDS]);

      await vi.waitFor(async () => {
        TestBed.tick();
        await Promise.resolve();
        expect(resource.value()).toEqual([exampleCDS]);
      });
    });

    it('[GET_CDS_DEPARTMENT]: Refetches on department change', async () => {
      const dep = signal<Department | null>(null);
      const resource = TestBed.runInInjectionContext(() => service.getCdsDepartment(dep));
      await tick();

      dep.set(exampleDepartment);
      await tick();
      httpMock.expectOne(`${BASE_URL}/with-id/${exampleDepartment.id}/cds`).flush([exampleCDS]);

      await vi.waitFor(async () => {
        TestBed.tick();
        await Promise.resolve();
        expect(resource.value()).toEqual([exampleCDS]);
      });
    });
  });
});