import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { env } from '@env';
import { exampleDocenteDetail, exampleDocenti } from '@mocks/docente-mock';
import { DocentiService } from './docenti.service';

const BASE_URL = env.api_url + '/v2/docenti';

const tick = async (times = 2): Promise<void> => {
  for (let i = 0; i < times; i++) {
    TestBed.tick();
    await Promise.resolve();
  }
};

describe('DocentiService', () => {
  let service: DocentiService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(DocentiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('[GET_DOCENTI]: loads the list once and reuses it', async () => {
    const resource = service.getDocenti();
    expect(service.getDocenti()).toBe(resource);
    await tick();

    httpMock.expectOne(BASE_URL).flush(exampleDocenti);

    await vi.waitFor(async () => {
      await tick(1);
      expect(resource.value()).toEqual(exampleDocenti);
    });
  });

  it('[GET_DOCENTE]: loads the teacher from the id', async () => {
    const id = signal<string | null>('allegra-dario');
    const resource = TestBed.runInInjectionContext(() => service.getDocente(id));
    await tick();

    httpMock.expectOne(`${BASE_URL}/allegra-dario/insegnamenti`).flush(exampleDocenteDetail);

    await vi.waitFor(async () => {
      await tick(1);
      expect(resource.value()).toEqual(exampleDocenteDetail);
    });
  });

  it('[GET_DOCENTE]: no request without an id', async () => {
    const id = signal<string | null>(null);
    const resource = TestBed.runInInjectionContext(() => service.getDocente(id));
    await tick();

    httpMock.expectNone(() => true);
    expect(resource.value()).toBeNull();
  });
});
