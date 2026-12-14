import { vi } from 'vitest';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { env } from '@env';
import { GraphView } from '@interfaces/graph-config.interface';
import { exampleCDS } from '@mocks/cds-mock';
import { exampleDocenteDetail } from '@mocks/docente-mock';
import { exampleQuestion } from '@mocks/question-mock';
import { exampleSchedaOpis } from '@mocks/scheda-mock';
import { Graph } from '@shared-ui/graph/graph';
import { of } from 'rxjs';
import { DocentePageComponent } from './docente';

const BASE_URL = env.api_url + '/v2/docenti';

@Component({
  selector: 'opis-graph',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class MockGraph {
  readonly dataChart = input.required<GraphView>();
}

const scheda = { ...exampleSchedaOpis, anno_accademico: '2024/2025' };
const detailWithSchede = {
  ...exampleDocenteDetail,
  insegnamenti: exampleDocenteDetail.insegnamenti.map((row) =>
    row.cds ? { ...row, schedeopis: scheda } : row,
  ),
};
const cdsOfYear = {
  ...exampleCDS,
  id: 10,
  insegnamenti: [{ ...exampleCDS.insegnamenti![0], schedeopis: scheda }],
};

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
    })
      .overrideComponent(DocentePageComponent, {
        remove: { imports: [Graph] },
        add: { imports: [MockGraph] },
      })
      .compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(DocentePageComponent);
    await settle();
  });

  afterEach(() => httpMock.verify());

  /** Weights and CdS data behind the charts. */
  const flushChartData = async (cdsList: object[] = [cdsOfYear]): Promise<void> => {
    httpMock.expectOne(`${env.api_url}/v2/domande`).flush([exampleQuestion]);
    await settle();
    httpMock.expectOne(`${env.api_url}/v2/cds/coarse/346/schedeopis`).flush(cdsList);
    await settle();
  };

  const graphs = (): GraphView[] =>
    fixture.debugElement
      .queryAll(By.directive(MockGraph))
      .map((el) => (el.componentInstance as MockGraph).dataChart());

  const click = async (selector: string, text?: string): Promise<void> => {
    const buttons = Array.from<HTMLElement>(fixture.nativeElement.querySelectorAll(selector));
    const button = text ? buttons.find((b) => b.textContent!.trim() === text) : buttons[0];
    button!.click();
    await settle();
  };

  const flush = async (body: object, status = 200): Promise<void> => {
    httpMock
      .expectOne(`${BASE_URL}/allegra-dario/insegnamenti`)
      .flush(body, status === 200 ? {} : { status, statusText: 'Error' });
    await settle();
  };

  it('[DOCENTE]: shows the courses grouped by year, loaded from the URL id', async () => {
    await flush(exampleDocenteDetail);
    await flushChartData();
    const page: HTMLElement = fixture.nativeElement;

    expect(page.querySelector('h2')!.textContent).toContain('Allegra Dario');
    expect(page.querySelector<HTMLImageElement>('.docente-header img')!.alt).toBe(
      'Foto di Allegra Dario',
    );
    expect(page.textContent).toContain('Nessuna scheda OPIS valida.');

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

  it('[DOCENTE]: says so when the teacher has no courses', async () => {
    await flush({ ...exampleDocenteDetail, insegnamenti: [] });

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
    await flushChartData();
    expect(fixture.nativeElement.querySelector('h2').textContent).toContain('Allegra Dario');
  });

  it('[DOCENTE]: shows a bar chart per CdS for the latest year, by V', async () => {
    await flush(detailWithSchede);
    await flushChartData();
    const page: HTMLElement = fixture.nativeElement;

    expect(page.querySelector<HTMLSelectElement>('.docente-year-select')!.value).toBe('2024/2025');
    expect(page.querySelector('.docente-chart-card h4')!.textContent).toContain(
      '(L-31) Informatica',
    );
    // "Tutti" by default: V1, V2 and V3 one under the other
    const pressed = Array.from(page.querySelectorAll('.docente-v-switch button')).map((b) =>
      b.getAttribute('aria-pressed'),
    );
    expect(pressed).toEqual(['true', 'false', 'false', 'false', 'true', 'false']);
    expect(graphs().length).toBe(3);
    expect(
      Array.from(page.querySelectorAll('.docente-bars h5')).map((h) => h.textContent!.trim()),
    ).toEqual(['V1', 'V2', 'V3']);
    const [bars] = graphs();
    expect(bars.type).toBe('bar');
    expect(bars.data.labels).toEqual([
      'AUDIO PROCESSING (2)',
      'INTERAZIONE E MULTIMEDIA - LABORATORIO',
    ]);
    expect(JSON.stringify(bars.options)).toContain('Media V1 CDS');

    await click('.docente-v-switch button', 'V3');
    expect(graphs().length).toBe(1);
    expect(JSON.stringify(graphs()[0].options)).toContain('Media V3 CDS');
    expect(page.querySelector('.docente-bars h5')).toBeNull();
  });

  it('[DOCENTE]: shows the yearly trend per course as lines', async () => {
    await flush(detailWithSchede);
    await flushChartData();

    await click('.docente-view-switch button', 'Andamento negli anni');
    expect(fixture.nativeElement.querySelector('.docente-year-select')).toBeNull();
    const lines = graphs();
    // MULTIMEDIA has no schede, so it gets no card
    expect(lines.length).toBe(2);
    expect(lines.every((graph) => graph.type === 'line')).toBe(true);
    expect(lines[0].data.labels).toEqual(['2024/2025']);
    const titles = Array.from(
      fixture.nativeElement.querySelectorAll('.docente-chart-card h4') as NodeListOf<HTMLElement>,
    ).map((h) => h.textContent!.trim());
    expect(titles).toEqual(['AUDIO PROCESSING', 'INTERAZIONE E MULTIMEDIA - LABORATORIO']);
  });

  it('[DOCENTE]: says so when no course has a trend to show', async () => {
    await flush(exampleDocenteDetail);
    await flushChartData();

    await click('.docente-view-switch button', 'Andamento negli anni');
    expect(graphs().length).toBe(0);
    expect(fixture.nativeElement.querySelector('.docente-state-wide').textContent).toContain(
      'Nessuna scheda OPIS valida.',
    );
  });

  it('[DOCENTE]: offers a retry when the OPIS data fails to load', async () => {
    await flush(detailWithSchede);
    httpMock.expectOne(`${env.api_url}/v2/domande`).flush([exampleQuestion]);
    await settle();
    httpMock
      .expectOne(`${env.api_url}/v2/cds/coarse/346/schedeopis`)
      .flush({}, { status: 500, statusText: 'Error' });
    await settle();
    const page: HTMLElement = fixture.nativeElement;

    expect(page.textContent).toContain('Impossibile caricare le valutazioni OPIS.');
    expect(page.textContent).not.toContain('Nessuna scheda OPIS valida.');

    page.querySelector<HTMLButtonElement>('.docente-charts .docente-retry')!.click();
    await settle();
    httpMock.expectOne(`${env.api_url}/v2/cds/coarse/346/schedeopis`).flush([cdsOfYear]);
    await settle();
    expect(graphs().length).toBe(3);
  });

  it('[DOCENTE]: explains V1, V2 and V3 on hover, focus and click', async () => {
    await flush(exampleDocenteDetail);
    await flushChartData();
    const page: HTMLElement = fixture.nativeElement;
    const wrapper = page.querySelector<HTMLElement>('.docente-v-info')!;
    const button = page.querySelector<HTMLButtonElement>('.docente-v-info-btn')!;
    const panel = (): HTMLElement => page.querySelector<HTMLElement>('.docente-v-info-panel')!;
    const render = async (): Promise<void> => {
      await settle();
      fixture.detectChanges();
    };

    expect(panel().hidden).toBe(true);
    expect(panel().querySelector('a')!.getAttribute('href')).toContain('/formula');

    wrapper.dispatchEvent(new MouseEvent('mouseenter'));
    await render();
    expect(panel().hidden).toBe(false);
    expect(button.getAttribute('aria-expanded')).toBe('true');

    vi.useFakeTimers();
    wrapper.dispatchEvent(new MouseEvent('mouseleave'));
    vi.advanceTimersByTime(300);
    vi.useRealTimers();
    await render();
    expect(panel().hidden).toBe(true);

    button.click();
    await render();
    wrapper.dispatchEvent(new MouseEvent('mouseleave'));
    await render();
    expect(panel().hidden).toBe(false);

    button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await render();
    expect(panel().hidden).toBe(true);

    button.dispatchEvent(new FocusEvent('focus'));
    await render();
    expect(panel().hidden).toBe(false);
    const link = panel().querySelector('a')!;
    link.focus();
    link.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await render();
    expect(panel().hidden).toBe(true);
    expect(document.activeElement).toBe(button);

    button.dispatchEvent(new FocusEvent('focus'));
    await render();
    vi.useFakeTimers();
    button.dispatchEvent(
      new FocusEvent('focusout', { bubbles: true, relatedTarget: document.body }),
    );
    vi.advanceTimersByTime(300);
    vi.useRealTimers();
    await render();
    expect(panel().hidden).toBe(true);
  });
});
