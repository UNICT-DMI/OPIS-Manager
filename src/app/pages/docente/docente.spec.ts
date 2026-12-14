import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { env } from '@env';
import { exampleDocenteDetail } from '@mocks/docente-mock';
import { of } from 'rxjs';
import { DocentePageComponent } from './docente';

const BASE_URL = env.api_url + '/v2/docenti';

const settle = async (): Promise<void> => {
  for (let i = 0; i < 5; i++) {
    TestBed.tick();
    await Promise.resolve();
  }
};

describe('DocentePageComponent', () => {
  let fixture: ComponentFixture<DocentePageComponent>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [DocentePageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { paramMap: of(convertToParamMap({ id: 'allegra-dario' })) },
        },
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(DocentePageComponent);
    await settle();
  });

  afterEach(() => httpMock.verify());

  const flush = async (body: object, status = 200): Promise<void> => {
    httpMock
      .expectOne(`${BASE_URL}/allegra-dario/insegnamenti`)
      .flush(body, status === 200 ? {} : { status, statusText: 'Error' });
    await settle();
  };

  it('[DOCENTE]: shows the courses grouped by year, loaded from the URL id', async () => {
    await flush(exampleDocenteDetail);
    const page: HTMLElement = fixture.nativeElement;

    expect(page.querySelector('h2')!.textContent).toContain('Allegra Dario');
    expect(page.querySelector('.docente-varianti')!.textContent).toContain(
      'ALLEGRA DARIO, DARIO ALLEGRA',
    );

    const years = Array.from(page.querySelectorAll('.docente-year h3')).map((h) =>
      h.textContent!.trim(),
    );
    expect(years).toEqual(['2024/2025', '2018/2019']);

    const teachings = Array.from(page.querySelectorAll('.docente-teaching')).map((li) =>
      li.textContent!.replace(/\s+/g, ' ').trim(),
    );
    expect(teachings[0]).toContain('AUDIO PROCESSING');
    expect(teachings[0]).toContain('canale 2');
    expect(teachings[0]).toContain('(L-31) Informatica');
    expect(teachings[0]).toContain('MATEMATICA E INFORMATICA');
    expect(teachings[1]).toContain('(LABORATORIO)');
    expect(teachings[1]).not.toContain('canale');
    expect(teachings[2]).toBe('MULTIMEDIA');
  });

  it('[DOCENTE]: hides other spellings when there is only one', async () => {
    await flush({ ...exampleDocenteDetail, varianti: ['Allegra Dario'], insegnamenti: [] });

    expect(fixture.nativeElement.querySelector('.docente-varianti')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Nessun insegnamento trovato.');
  });

  it('[DOCENTE]: shows not found for an unknown teacher', async () => {
    await flush({}, 404);

    expect(fixture.nativeElement.textContent).toContain('Docente non trovato.');
  });

  it('[DOCENTE]: offers a retry when loading fails for other reasons', async () => {
    await flush({}, 500);

    expect(fixture.nativeElement.textContent).toContain('Impossibile caricare il docente.');
    fixture.nativeElement.querySelector('button.docente-retry').click();
    await settle();
    await flush(exampleDocenteDetail);
    expect(fixture.nativeElement.querySelector('h2').textContent).toContain('Allegra Dario');
  });
});
