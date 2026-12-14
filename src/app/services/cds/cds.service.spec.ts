import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { signal, WritableSignal } from '@angular/core';
import { describe, it, beforeEach, afterEach, expect, vi } from 'vitest';
import { firstValueFrom } from 'rxjs';
import { CdsService } from './cds.service';
import { GraphService } from '@services/graph/graph.service';
import { CDS } from '@interfaces/cds.interface';
import { exampleCDS } from '@mocks/cds-mock';
import { env } from '@env';

// ─── Mock GraphService ────────────────────────────────────────────────────────
const buildMockGraphService = (): {
  graphKeySelected: WritableSignal<string>;
  graphBtns: WritableSignal<never[]>;
  manageGraphSelection: { isLoading: WritableSignal<boolean> };
  computeMeansPerYear: ReturnType<typeof vi.fn>;
} => ({
  graphKeySelected: signal('cds_general'),
  graphBtns: signal([]),
  manageGraphSelection: { isLoading: signal(false) },
  computeMeansPerYear: vi.fn().mockReturnValue({}),
});

// ─── Suite ────────────────────────────────────────────────────────────────────
describe('CdsService', () => {
  let service: CdsService;
  let httpMock: HttpTestingController;
  let mockGraphService: ReturnType<typeof buildMockGraphService>;

  beforeEach(() => {
    mockGraphService = buildMockGraphService();

    TestBed.configureTestingModule({
      providers: [
        CdsService,
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: GraphService, useValue: mockGraphService },
      ],
    });

    service = TestBed.inject(CdsService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  // ── cdsSelected ───────────────────────────────────────────────────────────
  it('[CDS-SERVICE]: should initialize cdsSelected as null', () => {
    expect(service.cdsSelected()).toBeNull();
  });

  it('[CDS-SERVICE]: should update cdsSelected', () => {
    service.cdsSelected.set(exampleCDS);
    expect(service.cdsSelected()).toEqual(exampleCDS);
  });

  // ── isLoading ─────────────────────────────────────────────────────────────
  it('[CDS-SERVICE]: should reflect true when graphService is loading', () => {
    mockGraphService.manageGraphSelection.isLoading.set(true);
    expect(service.isLoading()).toBe(true);
  });

  // ── teachingCdsApi ────────────────────────────────────────────────────────
  it('[CDS-SERVICE]: should call teachings API with correct URL', async () => {
    const promise = firstValueFrom(service['teachingCdsApi'](exampleCDS.id));

    const req = httpMock.expectOne(`${env.api_url}/v2/cds/with-id/${exampleCDS.id}/insegnamenti`);
    expect(req.request.method).toBe('GET');
    req.flush([{ id: 1, nome: 'Matematica' }]);

    await promise;
  });

  it('[CDS-SERVICE]: should throw when teachings API returns empty array', async () => {
    const promise = firstValueFrom(service['teachingCdsApi'](exampleCDS.id));

    httpMock.expectOne(`${env.api_url}/v2/cds/with-id/${exampleCDS.id}/insegnamenti`).flush([]);

    await expect(promise).rejects.toThrow('Nessun insegnamento trovato');
  });

  // ── cdsCoarseApi ───────────────────────────────────────────────────────────
  it('[CDS-SERVICE]: should call coarse API with correct URL', async () => {
    const promise = firstValueFrom(service['cdsCoarseApi'](exampleCDS.unict_id));

    const req = httpMock.expectOne(
      `${env.api_url}/v2/cds/coarse/${exampleCDS.unict_id}/schedeopis`,
    );
    expect(req.request.method).toBe('GET');
    req.flush([{ insegnamenti: [] }]);

    await promise;
  });

  it('[CDS-SERVICE]: should throw when coarse API returns empty array', async () => {
    const promise = firstValueFrom(service['cdsCoarseApi'](exampleCDS.unict_id));

    httpMock.expectOne(`${env.api_url}/v2/cds/coarse/${exampleCDS.unict_id}/schedeopis`).flush([]);

    await expect(promise).rejects.toThrow('Schede OPIS non trovate');
  });

  // ── getInfoCds ────────────────────────────────────────────────────────────
  it('[CDS-SERVICE]: should fetch teachings, coarse data and question weights in parallel', async () => {
    service.cdsSelected.set(exampleCDS);
    TestBed.tick();

    const teachings = httpMock.expectOne(
      `${env.api_url}/v2/cds/with-id/${exampleCDS.id}/insegnamenti`,
    );
    const coarse = httpMock.expectOne(
      `${env.api_url}/v2/cds/coarse/${exampleCDS.unict_id}/schedeopis`,
    );
    const weights = httpMock.expectOne(`${env.api_url}/v2/domande`);

    teachings.flush([{ id: 1, nome: 'Matematica' }]);
    coarse.flush([{ anno_accademico: '2024/2025', insegnamenti: [] }]);
    TestBed.tick();
    expect(service.getInfoCds.hasValue()).toBe(false);

    weights.flush([{ id: 1, gruppo: 'V1', peso_standard: 1 }]);
    TestBed.tick();
    await Promise.resolve();

    expect(service.getInfoCds.value()?.teachingsByYear).toEqual({ '2024/2025': [] });
  });

  // ── extractValidSchedeOpis ────────────────────────────────────────────────
  it('[CDS-SERVICE]: should extract only valid SchedeOpis', () => {
    const cdsList = [
      {
        insegnamenti: [
          { schedeopis: { domande: [[1, 2, 3, 4]], totale_schede: 10 } },
          { schedeopis: null },
        ],
      },
      { insegnamenti: [{ schedeopis: { domande: null } }] },
    ] as unknown as CDS[];

    expect(service['extractValidSchedeOpis'](cdsList).length).toBe(1);
  });

  it('[CDS-SERVICE]: should return empty array when no valid SchedeOpis exist', () => {
    const cdsList = [{ insegnamenti: [{ schedeopis: null }] }] as unknown as CDS[];
    expect(service['extractValidSchedeOpis'](cdsList)).toEqual([]);
  });

  // ── updateCDS ─────────────────────────────────────────────────────────────
  it('[CDS-SERVICE]: should call PUT with correct URL and token', async () => {
    const token = 'test-token';
    const promise = firstValueFrom(service.updateCDS(exampleCDS, token));

    const url = new URL(`${env.api_url}/v2/cds/with-id/${exampleCDS.id}`);
    url.searchParams.set('scostamento_numerosita', String(exampleCDS.scostamento_numerosita));
    url.searchParams.set('scostamento_media', String(exampleCDS.scostamento_media));

    const req = httpMock.expectOne(url.toString());
    expect(req.request.method).toBe('PUT');
    expect(req.request.headers.get('Authorization')).toBe(token);
    req.flush({});

    await promise;
  });

  it('[CDS-SERVICE]: should complete successfully on updateCDS', async () => {
    const promise = firstValueFrom(service.updateCDS(exampleCDS, 'token'));
    httpMock.expectOne(() => true).flush({});
    await expect(promise).resolves.toBeDefined();
  });

  // ── buildTeachingsByYear ──────────────────────────────────────────────────
  it('[CDS-SERVICE]: buildTeachingsByYear groups teachings by academic year', () => {
    const cdsList = [
      { anno_accademico: '2022/2023', insegnamenti: [{ id: 1 }] },
      { anno_accademico: '2023/2024', insegnamenti: [{ id: 2 }, { id: 3 }] },
    ] as unknown as CDS[];
    const result = service['buildTeachingsByYear'](cdsList);
    expect(result['2022/2023']).toEqual([{ id: 1 }]);
    expect(result['2023/2024']).toEqual([{ id: 2 }, { id: 3 }]);
  });

  it('[CDS-SERVICE]: buildTeachingsByYear defaults to empty array when insegnamenti missing', () => {
    const cdsList = [{ anno_accademico: '2023/2024' }] as unknown as CDS[];
    const result = service['buildTeachingsByYear'](cdsList);
    expect(result['2023/2024']).toEqual([]);
  });

  it('[CDS-SERVICE]: computeCdsMeans delegates to graphService', () => {
    const cdsList = [{ insegnamenti: [] }] as unknown as CDS[];
    service['computeCdsMeans'](cdsList);
    expect(mockGraphService.computeMeansPerYear).toHaveBeenCalled();
  });
});
