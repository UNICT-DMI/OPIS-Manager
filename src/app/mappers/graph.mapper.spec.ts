import { describe, it, expect } from 'vitest';
import { GraphMapper } from './graph.mapper';
import { MeansPerYear } from '@c_types/means-graph.type';
import { GraphView } from '@interfaces/graph-config.interface';
import { SchedaOpis } from '@interfaces/opis-record.interface';
import { Teaching } from '@interfaces/teaching.interface';
import { ACADEMIC_YEARS, AcademicYear } from '@values/years';
import { exampleDocenti } from '@mocks/docente-mock';
import { exampleSchedaOpis } from '@mocks/scheda-mock';

const YEAR_A = '2019/2020' as AcademicYear;
const YEAR_B = '2020/2021' as AcademicYear;

const makeMeans = (v1: number, v2: number, v3: number): MeansPerYear[AcademicYear] => [
  [v1, v2, v3],
  [],
];

const makeScheda = (overrides?: Partial<SchedaOpis>): SchedaOpis => ({
  ...exampleSchedaOpis,
  ...overrides,
});

const TWO_YEARS: MeansPerYear = {
  [YEAR_A]: makeMeans(1, 2, 3),
  [YEAR_B]: makeMeans(4, 5, 6),
} as MeansPerYear;

const ONE_YEAR: MeansPerYear = {
  [YEAR_A]: makeMeans(7, 8, 9),
} as MeansPerYear;

describe('GraphMapper', () => {
  describe('toCdsGeneralGraph / toTeachingGraph', () => {
    it('[TO_CDS_GENERAL_GRAPH]: type is "line"', () => {
      expect(GraphMapper.toCdsGeneralGraph(ONE_YEAR).type).toBe('line');
    });

    it('[TO_TEACHING_GRAPH]: type is "line"', () => {
      expect(GraphMapper.toTeachingGraph(ONE_YEAR).type).toBe('line');
    });

    it('[BUILD_LINE_GRAPH]: toCdsGeneralGraph and toTeachingGraph share the same implementation', () => {
      expect(GraphMapper.toCdsGeneralGraph).toBe(GraphMapper.toTeachingGraph);
    });

    it('[BUILD_LINE_GRAPH]: dataset labels are V1, V2, V3', () => {
      const { data } = GraphMapper.toCdsGeneralGraph(TWO_YEARS);
      expect(data.datasets.map((d) => d.label)).toEqual(['V1', 'V2', 'V3']);
    });

    it('[BUILD_LINE_GRAPH]: V1 data maps yearMeans[0] for each year', () => {
      const { data } = GraphMapper.toCdsGeneralGraph(TWO_YEARS);
      expect(data.datasets[0].data).toEqual([1, 4]);
    });

    it('[BUILD_LINE_GRAPH]: V2 data maps yearMeans[1] for each year', () => {
      const { data } = GraphMapper.toCdsGeneralGraph(TWO_YEARS);
      expect(data.datasets[1].data).toEqual([2, 5]);
    });

    it('[BUILD_LINE_GRAPH]: V3 data maps yearMeans[2] for each year', () => {
      const { data } = GraphMapper.toCdsGeneralGraph(TWO_YEARS);
      expect(data.datasets[2].data).toEqual([3, 6]);
    });

    it('[BUILD_LINE_GRAPH]: empty means, labels and datasets data are empty arrays', () => {
      const { data } = GraphMapper.toCdsGeneralGraph({} as MeansPerYear);
      expect(data.labels).toEqual([]);
      data.datasets.forEach((ds) => expect(ds.data).toEqual([]));
    });

    it('[BUILD_LINE_GRAPH]: datasets are copies, mutating result does not affect input', () => {
      const { data } = GraphMapper.toCdsGeneralGraph(ONE_YEAR);
      (data.datasets[0].data as number[]).push(99);
      const again = GraphMapper.toCdsGeneralGraph(ONE_YEAR);
      expect(again.data.datasets[0].data).toEqual([7]);
    });
  });

  describe('groupByYear', () => {
    it('[GROUP_BY_YEAR]: returns a record with all academic years as keys', () => {
      const result = GraphMapper.groupByYear([], () => makeScheda({ id: 0, anno_accademico: '' }));
      ACADEMIC_YEARS.forEach((y) => expect(result).toHaveProperty(y));
    });

    it('[GROUP_BY_YEAR]: empty input, all buckets are empty arrays', () => {
      const result = GraphMapper.groupByYear([], () => makeScheda({ id: 0, anno_accademico: '' }));
      Object.values(result).forEach((bucket) => expect(bucket).toEqual([]));
    });

    it('[GROUP_BY_YEAR]: item lands in the correct year bucket', () => {
      const scheda = makeScheda({ id: 1, anno_accademico: YEAR_A });
      const result = GraphMapper.groupByYear([{ anno_accademico: YEAR_A }], () => scheda);
      expect(result[YEAR_A]).toContain(scheda);
    });

    it('[GROUP_BY_YEAR]: item with unknown year is silently ignored', () => {
      const result = GraphMapper.groupByYear([{ anno_accademico: '1999/2000' }], () =>
        makeScheda({ id: 0, anno_accademico: '1999/2000' }),
      );
      Object.values(result).forEach((bucket) => expect(bucket).toEqual([]));
    });

    it('[GROUP_BY_YEAR]: multiple items same year, all appended in order', () => {
      const s1 = makeScheda({ id: 1, anno_accademico: YEAR_A });
      const s2 = makeScheda({ id: 2, anno_accademico: YEAR_A });
      const schedas = [s1, s2];
      let i = 0;
      const result = GraphMapper.groupByYear(
        [{ anno_accademico: YEAR_A }, { anno_accademico: YEAR_A }],
        () => schedas[i++],
      );
      expect(result[YEAR_A]).toEqual([s1, s2]);
    });

    it('[GROUP_BY_YEAR]: items spread across different years', () => {
      const sA = makeScheda({ id: 1, anno_accademico: YEAR_A });
      const sB = makeScheda({ id: 2, anno_accademico: YEAR_B });
      const schedas = [sA, sB];
      let i = 0;
      const result = GraphMapper.groupByYear(
        [{ anno_accademico: YEAR_A }, { anno_accademico: YEAR_B }],
        () => schedas[i++],
      );
      expect(result[YEAR_A]).toEqual([sA]);
      expect(result[YEAR_B]).toEqual([sB]);
    });
  });

  describe('schedeDomain', () => {
    it('[SCHEDE_DOMAIN]: returns null for no teachings', () =>
      expect(GraphMapper.schedeDomain([])).toBeNull());

    it('[SCHEDE_DOMAIN]: returns min and max schede, missing schede counted as 0', () => {
      const teachings = [
        { schedeopis: { totale_schede: 30 } },
        { schedeopis: { totale_schede: 7 } },
        { schedeopis: null },
      ] as unknown as Teaching[];
      expect(GraphMapper.schedeDomain(teachings)).toEqual({ min: 0, max: 30 });
    });
  });

  describe('toAcademicYearGraph', () => {
    type AnnotationOptions = {
      plugins?: { annotation?: { annotations?: Record<string, { xMin?: number }> } };
    };
    const makeTeaching = (overrides: Partial<Teaching> = {}): Teaching =>
      ({
        id: 1,
        nome: 'Algebra',
        canale: 'no',
        docente: 'Mario',
        schedeopis: { totale_schede: 10 } as SchedaOpis,
        ...overrides,
      }) as Teaching;

    it('[TO_ACADEMIC_YEAR_GRAPH]: type is "bar"', () => {
      const graph = GraphMapper.toAcademicYearGraph([makeTeaching()], [3.5], null, 0);
      expect(graph.type).toBe('bar');
    });

    it('[TO_ACADEMIC_YEAR_GRAPH]: labels include canale when canale !== "no"', () => {
      const graph = GraphMapper.toAcademicYearGraph(
        [makeTeaching({ canale: 'A - L' })],
        [1],
        null,
        0,
      );
      expect(graph.data.labels).toEqual(['Algebra (A - L)']);
    });

    it('[TO_ACADEMIC_YEAR_GRAPH]: labels omit canale when canale === "no"', () => {
      const graph = GraphMapper.toAcademicYearGraph([makeTeaching()], [1], null, 0);
      expect(graph.data.labels).toEqual(['Algebra']);
    });

    it('[TO_ACADEMIC_YEAR_GRAPH]: cdsMean annotation present when cdsMean is a finite number', () => {
      const graph = GraphMapper.toAcademicYearGraph([makeTeaching()], [1], 5, 1);
      const ann = (graph.options as AnnotationOptions)?.plugins?.annotation?.annotations;
      expect(ann?.['cdsMean']).toBeDefined();
      expect(ann?.['cdsMean'].xMin).toBe(5);
    });

    it('[TO_ACADEMIC_YEAR_GRAPH]: cdsMean annotation absent when cdsMean is null', () => {
      const graph = GraphMapper.toAcademicYearGraph([makeTeaching()], [1], null, 0);
      const ann = (graph.options as AnnotationOptions)?.plugins?.annotation?.annotations;
      expect(ann?.['cdsMean']).toBeUndefined();
    });

    it('[TO_ACADEMIC_YEAR_GRAPH]: handles missing schedeopis and docente', () => {
      const graph = GraphMapper.toAcademicYearGraph(
        [{ id: 1, nome: 'X', canale: 'no' } as unknown as Teaching],
        [1],
        null,
        0,
      );
      expect(graph.data.labels).toEqual(['X']);
    });

    it('[TO_ACADEMIC_YEAR_GRAPH]: empty teachings yields empty datasets', () => {
      const graph = GraphMapper.toAcademicYearGraph([], [], null, 0);
      expect(graph.data.labels).toEqual([]);
    });

    it('[TO_ACADEMIC_YEAR_GRAPH]: same schede count gradient maps all to max color', () => {
      const teachings = [
        makeTeaching({ id: 1, schedeopis: { totale_schede: 5 } as unknown as SchedaOpis }),
        makeTeaching({ id: 2, schedeopis: { totale_schede: 5 } as unknown as SchedaOpis }),
      ];
      const graph = GraphMapper.toAcademicYearGraph(teachings, [1, 2], null, 0);
      const colors = graph.data.datasets[0].backgroundColor as string[];
      expect(colors[0]).toBe(colors[1]);
    });

    it('[TO_ACADEMIC_YEAR_GRAPH]: a single teaching at the domain min is yellow, not green', () => {
      const teaching = makeTeaching({ schedeopis: { totale_schede: 10 } as SchedaOpis });
      const graph = GraphMapper.toAcademicYearGraph([teaching], [1], null, 0, {
        min: 10,
        max: 100,
      });
      expect(graph.data.datasets[0].backgroundColor).toEqual(['rgba(255, 200, 45, 1)']);
    });

    it('[TO_ACADEMIC_YEAR_GRAPH]: a single teaching at the domain max is green', () => {
      const teaching = makeTeaching({ schedeopis: { totale_schede: 100 } as SchedaOpis });
      const graph = GraphMapper.toAcademicYearGraph([teaching], [1], null, 0, {
        min: 10,
        max: 100,
      });
      expect(graph.data.datasets[0].backgroundColor).toEqual(['rgba(0, 121, 107, 1)']);
    });

    it('[TO_ACADEMIC_YEAR_GRAPH]: a teaching keeps its colour when shown alone with the full domain', () => {
      const teachings = [10, 50, 100].map((n, i) =>
        makeTeaching({ id: i, schedeopis: { totale_schede: n } as SchedaOpis }),
      );
      const full = GraphMapper.toAcademicYearGraph(teachings, [1, 2, 3], null, 0);
      const alone = GraphMapper.toAcademicYearGraph(
        [teachings[1]],
        [2],
        null,
        0,
        GraphMapper.schedeDomain(teachings),
      );
      const fullColors = full.data.datasets[0].backgroundColor as string[];
      expect(alone.data.datasets[0].backgroundColor).toEqual([fullColors[1]]);
    });

    it('[TO_ACADEMIC_YEAR_GRAPH]: counts outside the domain are clamped to its colours', () => {
      const teachings = [5, 200].map((n, i) =>
        makeTeaching({ id: i, schedeopis: { totale_schede: n } as SchedaOpis }),
      );
      const graph = GraphMapper.toAcademicYearGraph(teachings, [1, 2], null, 0, {
        min: 10,
        max: 100,
      });
      expect(graph.data.datasets[0].backgroundColor).toEqual([
        'rgba(255, 200, 45, 1)',
        'rgba(0, 121, 107, 1)',
      ]);
    });

    it('[TO_ACADEMIC_YEAR_GRAPH]: label includes nome_modulo and canale when both present', () => {
      const graph = GraphMapper.toAcademicYearGraph(
        [makeTeaching({ canale: '1', nome_modulo: 'LABORATORIO' })],
        [1],
        null,
        0,
      );
      expect(graph.data.labels).toEqual(['Algebra - LABORATORIO (1)']);
    });

    it('[TO_ACADEMIC_YEAR_GRAPH]: sub-threshold schede render as a small grey stub', () => {
      const teachings = [
        makeTeaching({ id: 1, schedeopis: { totale_schede: 4 } as unknown as SchedaOpis }),
        makeTeaching({ id: 2, schedeopis: { totale_schede: 50 } as unknown as SchedaOpis }),
      ];
      const graph = GraphMapper.toAcademicYearGraph(teachings, [0, 2], null, 0);
      const data = graph.data.datasets[0].data as number[];
      const colors = graph.data.datasets[0].backgroundColor as string[];
      expect(data[0]).toBeGreaterThan(0);
      expect(data[0]).toBeLessThan(data[1]);
      expect(data[1]).toBe(2);
      expect(colors[0]).toBe('rgba(200, 200, 200, 0.6)');
      expect(colors[1]).not.toBe('rgba(200, 200, 200, 0.6)');
    });

    type TooltipCallbacks = {
      title: (items: { dataIndex: number }[]) => string;
      label: (item: { dataIndex: number; parsed: { x: number } }) => string | string[];
    };
    const tooltipCallbacks = (graph: { options?: unknown }): TooltipCallbacks =>
      (graph.options as { plugins: { tooltip: { callbacks: TooltipCallbacks } } }).plugins.tooltip
        .callbacks;

    it('[TO_ACADEMIC_YEAR_GRAPH]: tooltip title returns the row label', () => {
      const graph = GraphMapper.toAcademicYearGraph([makeTeaching({ canale: 'A' })], [1], null, 0);
      expect(tooltipCallbacks(graph).title([{ dataIndex: 0 }])).toBe('Algebra (A)');
    });

    it('[TO_ACADEMIC_YEAR_GRAPH]: tooltip label shows docente, schede and the V value', () => {
      const graph = GraphMapper.toAcademicYearGraph([makeTeaching()], [3.5], null, 1);
      expect(tooltipCallbacks(graph).label({ dataIndex: 0, parsed: { x: 3.5 } })).toEqual([
        'Docente: Mario',
        'Schede OPIS: 10',
        'V2: 3.5',
      ]);
    });

    it('[TO_ACADEMIC_YEAR_GRAPH]: tooltip label reads "Dati insufficienti" for sub-threshold rows', () => {
      const graph = GraphMapper.toAcademicYearGraph(
        [makeTeaching({ schedeopis: { totale_schede: 4 } as unknown as SchedaOpis })],
        [0],
        null,
        0,
      );
      const label = tooltipCallbacks(graph).label({ dataIndex: 0, parsed: { x: 0 } });
      expect(label).toContain('Dati insufficienti (N/D)');
    });

    it('[TO_ACADEMIC_YEAR_GRAPH]: tooltip label returns "" when meta is missing', () => {
      const graph = GraphMapper.toAcademicYearGraph([makeTeaching()], [1], null, 0);
      expect(tooltipCallbacks(graph).label({ dataIndex: 99, parsed: { x: 0 } })).toBe('');
    });

    describe('teacher under each course', () => {
      const byVariant = new Map(exampleDocenti.flatMap((d) => d.varianti.map((v) => [v, d])));
      type YTicks = { autoSkip: boolean; callback: (value: number, index: number) => string[] };
      const yTicks = (graph: GraphView): YTicks =>
        (graph.options?.scales?.['y'] as unknown as { ticks: YTicks }).ticks;

      it('[TO_ACADEMIC_YEAR_GRAPH]: links a known spelling to the teacher page', () => {
        const graph = GraphMapper.toAcademicYearGraph(
          [makeTeaching({ docente: 'DARIO ALLEGRA' })],
          [1],
          null,
          0,
          null,
          byVariant,
        );
        expect(graph.subLabels).toEqual([
          {
            text: 'Allegra Dario',
            route: ['/docenti', 'allegra-dario'],
            ariaLabel: 'Allegra Dario, docente di Algebra',
          },
        ]);
      });

      it('[TO_ACADEMIC_YEAR_GRAPH]: shows an unknown spelling without a link', () => {
        const graph = GraphMapper.toAcademicYearGraph(
          [makeTeaching({ docente: 'ROSSI MARIO' })],
          [1],
          null,
          0,
          null,
          byVariant,
        );
        expect(graph.subLabels).toEqual([{ text: 'ROSSI MARIO', route: null }]);
      });

      it('[TO_ACADEMIC_YEAR_GRAPH]: rows without a teacher get no sub-label', () => {
        const graph = GraphMapper.toAcademicYearGraph(
          [
            makeTeaching({ docente: 'ALLEGRA DARIO' }),
            makeTeaching({ docente: null as unknown as string }),
          ],
          [1, 2],
          null,
          0,
          null,
          byVariant,
        );
        expect(graph.subLabels?.[1]).toBeNull();
      });

      it('[TO_ACADEMIC_YEAR_GRAPH]: leaves a second tick line and taller rows for the teacher', () => {
        const graph = GraphMapper.toAcademicYearGraph(
          [makeTeaching({ canale: 'A' }), makeTeaching({ nome: 'Fisica' })],
          [1, 2],
          null,
          0,
          null,
          new Map(),
        );
        expect(graph.heightPx).toBe(80 + 2 * 40);
        expect(yTicks(graph).autoSkip).toBe(false);
        expect(yTicks(graph).callback(1, 1)).toEqual(['Fisica', '']);
      });

      it('[TO_ACADEMIC_YEAR_GRAPH]: no teacher lines without a teacher lookup', () => {
        const graph = GraphMapper.toAcademicYearGraph([makeTeaching()], [1]);
        expect(graph.subLabels).toBeUndefined();
        expect(graph.heightPx).toBe(80 + 32);
      });

      it('[TO_ACADEMIC_YEAR_GRAPH]: a year without teachers keeps the plain chart', () => {
        const graph = GraphMapper.toAcademicYearGraph(
          [makeTeaching({ docente: null as unknown as string })],
          [1],
          null,
          0,
          null,
          byVariant,
        );
        expect(graph.subLabels).toBeUndefined();
        expect(graph.heightPx).toBe(80 + 32);
        expect(graph.options?.scales?.['y']).not.toHaveProperty('ticks');
      });
    });
  });
});
