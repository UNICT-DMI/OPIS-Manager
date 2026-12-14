import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA, provideZonelessChangeDetection } from '@angular/core';

import { Graph } from './graph';
import { OpisGroup } from '@enums/opis-group.enum';
import { GraphView } from '@interfaces/graph-config.interface';
import { provideRouter } from '@angular/router';
import { Chart, ChartDataset, ChartType } from 'chart.js';

const makeDataset = (label: string): ChartDataset => ({ label, data: [1, 2, 3] });

const makeGraphView = (...labels: string[]): GraphView => ({
  type: 'line' as ChartType,
  data: { labels: [], datasets: labels.map(makeDataset) },
});

describe('Graph', () => {
  let fixture: ComponentFixture<Graph>;
  let component: Graph;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Graph],
      providers: [provideZonelessChangeDetection(), provideRouter([])],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(Graph);
    component = fixture.componentInstance;
  });

  const init = (view: GraphView): void => {
    fixture.componentRef.setInput('dataChart', view);
    component.ngOnInit();
  };

  it('[GRAPH]: should create', () => {
    fixture.componentRef.setInput('dataChart', makeGraphView());
    expect(component).toBeTruthy();
  });

  it('[GRAPH]: chartOptions has beginAtZero on y axis', () => {
    fixture.componentRef.setInput('dataChart', makeGraphView());
    expect(component['chartOptions']()?.scales?.['y']).toMatchObject({ beginAtZero: true });
  });

  it('[GRAPH]: chartOptions has legend display true', () => {
    fixture.componentRef.setInput('dataChart', makeGraphView());
    expect(component['chartOptions']()?.plugins?.legend?.display).toBe(true);
  });

  it('[ADD_BRAND_COLOR]: unknown label, dataset is returned unchanged', () => {
    const view = makeGraphView('unknown-label');
    init(view);
    const ds = component.dataChart().data.datasets[0];
    expect(ds.borderColor).toBeUndefined();
    expect(ds.backgroundColor).toBeUndefined();
  });

  it('[ADD_BRAND_COLOR]: mix of known and unknown labels, only known gets colors', () => {
    const view = makeGraphView(OpisGroup.Group1, 'other');
    init(view);
    const [known, unknown] = component.dataChart().data.datasets;
    expect(known.borderColor).toBeDefined();
    expect(unknown.borderColor).toBeUndefined();
  });

  it('[ADD_BRAND_COLOR]: original dataset properties are preserved', () => {
    const view = makeGraphView(OpisGroup.Group1);
    init(view);
    expect(component.dataChart().data.datasets[0].data).toEqual([1, 2, 3]);
  });

  it('[HEX_TO_RGBA]: correctly converts hex to rgba', () => {
    const result = component['hexToRgba']('#1e3a5f', 0.6);
    expect(result).toBe('rgba(30, 58, 95, 0.6)');
  });

  it('[IS_OPIS_GROUP]: V1, V2, V3 are valid OpisGroupType', () => {
    [OpisGroup.Group1, OpisGroup.Group2, OpisGroup.Group3].forEach((v) =>
      expect(component['isOpisGroup'](v)).toBe(true),
    );
  });

  it('[IS_OPIS_GROUP]: arbitrary string is not a valid OpisGroupType', () => {
    expect(component['isOpisGroup']('not-a-group')).toBe(false);
  });

  describe('sub-labels', () => {
    const withSubLabels = (): GraphView => ({
      ...makeGraphView(),
      type: 'bar',
      subLabels: [
        {
          text: 'Allegra Dario',
          route: ['/docenti', 'allegra-dario'],
          ariaLabel: 'Allegra Dario, docente di AP',
        },
        { text: 'ROSSI MARIO', route: null },
        null,
      ],
    });

    const fakeChart = (axis = 'y'): Chart =>
      ({
        scales: {
          y: {
            axis,
            left: 10,
            right: 200,
            ticks: [{}, {}, {}],
            getPixelForTick: (i: number) => 20 + i * 40,
            options: {
              ticks: { font: { size: 10, lineHeight: 1.5 }, padding: 3 },
              grid: { display: true, drawTicks: true, tickLength: 8 },
            },
          },
        },
        canvas: { offsetLeft: 5, offsetTop: 7 },
      }) as unknown as Chart;

    it('[SUB_LABELS]: places each label on the second line of its tick', () => {
      fixture.componentRef.setInput('dataChart', withSubLabels());
      component['placeSubLabels'](fakeChart());
      expect(component['subLabelBoxes']()).toEqual([
        { top: 7 + 20 + 7.5, left: 15, width: 179 },
        { top: 7 + 60 + 7.5, left: 15, width: 179 },
        { top: 7 + 100 + 7.5, left: 15, width: 179 },
      ]);
    });

    it('[SUB_LABELS]: places nothing for a chart without sub-labels', () => {
      fixture.componentRef.setInput('dataChart', withSubLabels());
      component['placeSubLabels'](fakeChart());
      fixture.componentRef.setInput('dataChart', makeGraphView());
      component['placeSubLabels'](fakeChart());
      expect(component['subLabelBoxes']()).toEqual([]);
    });

    it('[SUB_LABELS]: places nothing when the category axis is not vertical', () => {
      fixture.componentRef.setInput('dataChart', withSubLabels());
      component['placeSubLabels'](fakeChart('x'));
      expect(component['subLabelBoxes']()).toEqual([]);
    });

    it('[SUB_LABELS]: the chart plugin places the labels after each layout', () => {
      fixture.componentRef.setInput('dataChart', withSubLabels());
      const plugin = component['chartPlugins'][0] as unknown as {
        afterLayout: (chart: Chart) => void;
      };
      plugin.afterLayout(fakeChart());
      expect(component['subLabelBoxes']()).toHaveLength(3);
    });

    it('[SUB_LABELS]: renders a link for known teachers and text for the others', async () => {
      fixture.componentRef.setInput('dataChart', withSubLabels());
      component['placeSubLabels'](fakeChart());
      fixture.detectChanges();
      await fixture.whenStable();

      const el: HTMLElement = fixture.nativeElement;
      const items = el.querySelectorAll('.sub-labels li');
      expect(items).toHaveLength(2);

      const link = items[0].querySelector('a')!;
      expect(link.textContent).toBe('Allegra Dario');
      expect(link.getAttribute('href')).toBe('/docenti/allegra-dario');
      expect(link.getAttribute('aria-label')).toBe('Allegra Dario, docente di AP');
      expect((items[0] as HTMLElement).style.top).toBe('34.5px');

      expect(items[1].querySelector('a')).toBeNull();
      expect(items[1].querySelector('span')?.textContent).toBe('ROSSI MARIO');
    });
  });
});
