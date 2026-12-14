import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  ActivatedRoute,
  convertToParamMap,
  ParamMap,
  provideRouter,
  Router,
} from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { env } from '@env';
import { exampleDocenti } from '@mocks/docente-mock';
import { AnalyticsService } from '@services/analytics/analytics.service';
import { DocentiPageComponent } from './docenti';

const BASE_URL = env.api_url + '/v2/docenti';

const settle = async (): Promise<void> => {
  for (let i = 0; i < 5; i++) {
    TestBed.tick();
    await Promise.resolve();
  }
};

describe('DocentiPageComponent', () => {
  let fixture: ComponentFixture<DocentiPageComponent>;
  let httpMock: HttpTestingController;
  let router: Router;
  const trackEvent = vi.fn();

  let queryParamMap: BehaviorSubject<ParamMap>;

  const setup = async (query?: string): Promise<void> => {
    queryParamMap = new BehaviorSubject(convertToParamMap(query ? { q: query } : {}));
    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [DocentiPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        // clicking a teacher follows its routerLink
        provideRouter([{ path: 'docenti/:id', children: [] }]),
        { provide: AnalyticsService, useValue: { trackEvent } },
        { provide: ActivatedRoute, useValue: { queryParamMap } },
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);

    fixture = TestBed.createComponent(DocentiPageComponent);
    await settle();
  };

  const flushList = async (body: object = exampleDocenti, status = 200): Promise<void> => {
    httpMock
      .expectOne(BASE_URL)
      .flush(body, status === 200 ? {} : { status, statusText: 'Server Error' });
    await settle();
  };

  const names = (): string[] =>
    Array.from(
      fixture.nativeElement.querySelectorAll('.docenti-item-name') as NodeListOf<HTMLElement>,
    ).map((el) => el.textContent!.trim());

  afterEach(() => httpMock.verify());

  it('[DOCENTI]: lists all teachers with years and course count', async () => {
    await setup();
    await flushList();

    expect(names()).toEqual(['Allegra Dario', 'Allegra Stefania', "D'Amico Fabio"]);
    const info = fixture.nativeElement.querySelector('.docenti-item-info').textContent;
    expect(info).toContain('dal 2018/2019 al 2024/2025');
    expect(info).toContain('18');
    const avatars = fixture.nativeElement.querySelectorAll('.docenti-item opis-docente-avatar');
    expect(avatars[0].querySelector('img').alt).toBe('Foto di Allegra Dario');
    expect(avatars[1].textContent.trim()).toBe('AS');
    expect(fixture.nativeElement.querySelector('.docenti-count').textContent).toContain(
      '3 docenti',
    );
  });

  it('[DOCENTI]: restores the search from the URL', async () => {
    await setup('darioallegra');
    await flushList();

    expect(names()).toEqual(['Allegra Dario']);
    expect(fixture.nativeElement.querySelector('.docenti-count').textContent).toContain(
      '1 docente',
    );
  });

  it('[DOCENTI]: follows the URL when the query param changes', async () => {
    await setup('stefania');
    await flushList();
    expect(names()).toEqual(['Allegra Stefania']);

    queryParamMap.next(convertToParamMap({}));
    await settle();

    const input: HTMLInputElement = fixture.nativeElement.querySelector('.docenti-search');
    expect(input.value).toBe('');
    expect(names()).toHaveLength(3);
  });

  it('[DOCENTI]: filters while typing and keeps the query in the URL', async () => {
    await setup();
    await flushList();

    const input: HTMLInputElement = fixture.nativeElement.querySelector('.docenti-search');
    input.value = 'stefania';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(names()).toEqual(['Allegra Stefania']);
    expect(router.navigate).toHaveBeenLastCalledWith(
      [],
      expect.objectContaining({
        queryParams: { q: 'stefania' },
        replaceUrl: true,
      }),
    );

    input.value = 'nessuno';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Nessun docente trovato.');

    input.value = '';
    input.dispatchEvent(new Event('input'));
    expect(router.navigate).toHaveBeenLastCalledWith(
      [],
      expect.objectContaining({
        queryParams: { q: null },
      }),
    );
  });

  it('[DOCENTI]: shows more results on request', async () => {
    const many = Array.from({ length: 70 }, (_, i) => ({
      ...exampleDocenti[0],
      id: `docente-${i}`,
      nome: `Docente ${String(i).padStart(2, '0')}`,
      anni: ['2020/2021'],
    }));
    await setup();
    await flushList(many);

    expect(names()).toHaveLength(60);
    expect(fixture.nativeElement.querySelector('.docenti-item-info').textContent).toContain(
      '2020/2021',
    );
    fixture.nativeElement.querySelector('button.docenti-more').click();
    fixture.detectChanges();
    expect(names()).toHaveLength(70);
    expect(fixture.nativeElement.querySelector('button.docenti-more')).toBeNull();
  });

  it('[DOCENTI]: tracks the selected teacher', async () => {
    await setup();
    await flushList();

    fixture.nativeElement.querySelector('.docenti-item').click();
    expect(trackEvent).toHaveBeenCalledWith('select_docente', {
      docente_id: 'allegra-dario',
      search_query: '',
    });
  });

  it('[DOCENTI]: shows an error with a retry button', async () => {
    await setup();
    await flushList({}, 500);

    expect(fixture.nativeElement.textContent).toContain('Impossibile caricare');
    fixture.nativeElement.querySelector('button.docenti-more').click();
    await settle();
    await flushList();
    expect(names()).toHaveLength(3);
  });
});
