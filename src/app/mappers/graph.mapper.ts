import { MeansPerYear } from '@c_types/means-graph.type';
import { Docente } from '@interfaces/docente.interface';
import { GraphView, SubLabel } from '@interfaces/graph-config.interface';
import { SchedaOpis } from '@interfaces/opis-record.interface';
import { Teaching } from '@interfaces/teaching.interface';
import { boxplotStats, round } from '@utils/statistics.utils/statistics.utils';
import { typedKeys } from '@utils/object-helpers.utils';
import { MIN_VALID_SCHEDE } from '@values/opis-thresholds';
import { ACADEMIC_YEARS, AcademicYear } from '@values/years';
import { ChartData, ChartType } from 'chart.js';

/** Range of OPIS schede counts that the bar colour gradient is scaled on. */
export interface SchedeDomain {
  min: number;
  max: number;
}

/**
 * Pure mapping class: transforms pre-computed data into GraphView objects
 * compatible with ng-chart. No injected dependencies, no state.
 * Use static methods directly wherever needed (service, component, resolver).
 */
export class GraphMapper {
  private static buildLineGraph(means: MeansPerYear): GraphView {
    const labels: AcademicYear[] = [];
    const v1: number[] = [];
    const v2: number[] = [];
    const v3: number[] = [];

    for (const year of typedKeys(means)) {
      const [yearMeans] = means[year];
      labels.push(year);
      v1.push(yearMeans[0]);
      v2.push(yearMeans[1]);
      v3.push(yearMeans[2]);
    }

    return {
      type: 'line',
      data: {
        labels,
        datasets: [
          { label: 'V1', data: [...v1] },
          { label: 'V2', data: [...v2] },
          { label: 'V3', data: [...v3] },
        ],
      },
    };
  }

  static groupByYear<T extends { anno_accademico: string }>(
    items: T[],
    getScheda: (item: T) => SchedaOpis,
  ): Record<AcademicYear, SchedaOpis[]> {
    const initial = Object.fromEntries(
      ACADEMIC_YEARS.map((year) => [year, []]),
    ) as unknown as Record<AcademicYear, SchedaOpis[]>;

    return items.reduce((acc, item) => {
      const year = item.anno_accademico as AcademicYear;
      acc[year]?.push(getScheda(item));
      return acc;
    }, initial);
  }
  /** Min and max schede count over the given teachings, or null when there are none. */
  static schedeDomain(teachings: Teaching[]): SchedeDomain | null {
    if (!teachings.length) return null;
    const counts = teachings.map((t) => t.schedeopis?.totale_schede ?? 0);
    return { min: Math.min(...counts), max: Math.max(...counts) };
  }

  static toCdsGeneralGraph = GraphMapper.buildLineGraph;
  static toTeachingGraph = GraphMapper.buildLineGraph;

  static toAcademicYearGraph(
    teachings: Teaching[],
    values: number[],
    cdsMean: number | null = null,
    vIndex: 0 | 1 | 2 = 0,
    schedeDomain: SchedeDomain | null = null,
    /** Shows each course's teacher under its name; none when not given. */
    docentiByVariant: ReadonlyMap<string, Docente> | null = null,
  ): GraphView {
    const vLabel = `V${vIndex + 1}`;
    const schedeCounts = teachings.map((t) => t.schedeopis?.totale_schede ?? 0);
    const insufficient = schedeCounts.map((count) => count < MIN_VALID_SCHEDE);

    // Sub-threshold sections get a small grey stub (not their misleading ~0 score):
    // a visible marker that reads as "no usable data", scaled so it stays a sliver
    // regardless of the V range. Grey sets it apart from the score gradient.
    const maxValid = values.reduce((m, v, i) => (insufficient[i] ? m : Math.max(m, v)), 0);
    const stub = (maxValid > 0 ? maxValid : 1) * 0.03;
    const barData = values.map((v, i) => (insufficient[i] ? stub : v));
    const colors = GraphMapper.buildSchedeColorGradient(schedeCounts, schedeDomain).map(
      (color, i) => (insufficient[i] ? 'rgba(200, 200, 200, 0.6)' : color),
    );

    const labels = teachings.map((t) => {
      const base = t.nome_modulo ? `${t.nome} - ${t.nome_modulo}` : t.nome;
      return t.canale && t.canale !== 'no' ? `${base} (${t.canale})` : base;
    });

    // Teacher under each course name, linked to their page when the spelling is a known one.
    const subLabels = teachings.map((t, i): SubLabel | null => {
      if (!docentiByVariant || !t.docente?.trim()) return null;
      const docente = docentiByVariant.get(t.docente);
      if (!docente) return { text: t.docente, route: null };
      return {
        text: docente.nome,
        route: ['/docenti', docente.id],
        ariaLabel: `${docente.nome}, docente di ${labels[i]}`,
      };
    });
    const withTeachers = subLabels.some((label) => label !== null);

    const meta = teachings.map((t, i) => ({
      docente: t.docente ?? '—',
      schede: schedeCounts[i],
      label: labels[i],
      insufficient: insufficient[i],
    }));

    const annotations: Record<string, object> = {};
    if (cdsMean != null && Number.isFinite(cdsMean)) {
      annotations['cdsMean'] = {
        type: 'line',
        xMin: cdsMean,
        xMax: cdsMean,
        borderColor: 'red',
        borderWidth: 2,
        label: {
          content: `Media ${vLabel} CDS`,
          display: true,
          position: 'end',
          backgroundColor: 'red',
          color: 'white',
          font: { size: 11 },
        },
      };
    }

    return {
      type: 'bar',
      heightPx: 80 + teachings.length * (withTeachers ? 40 : 32),
      ...(withTeachers && { subLabels }),
      data: {
        labels,
        datasets: [
          {
            data: barData,
            backgroundColor: colors,
            hoverBackgroundColor: colors,
            borderWidth: 1,
          },
        ],
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: { beginAtZero: true },
          y: {
            beginAtZero: true,
            // Each tick needs its own row: the teacher line is laid over it by index.
            ...(withTeachers && {
              ticks: {
                autoSkip: false,
                // An empty second line keeps room for the teacher under the course name.
                callback: (_value: string | number, index: number) => [labels[index], ''],
              },
            }),
          },
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            titleFont: { size: 16 },
            bodyFont: { size: 15 },
            padding: 10,
            callbacks: {
              title: (items) => meta[items[0].dataIndex]?.label ?? '',
              label: (item): string | string[] => {
                const m = meta[item.dataIndex];
                if (!m) return '';
                return [
                  `Docente: ${m.docente}`,
                  `Schede OPIS: ${m.schede}`,
                  m.insufficient ? 'Dati insufficienti (N/D)' : `${vLabel}: ${item.parsed.x}`,
                ];
              },
            },
          },
          annotation: { annotations },
        },
      },
    };
  }

  static toBoxplotGraph(valuesPerV: number[][]): GraphView {
    const groups = ['V1', 'V2', 'V3'] as const;
    const allStats = groups.map((_, i) => boxplotStats(valuesPerV[i] ?? []));

    const dataMin = Math.min(...allStats.map((s) => s.min));
    const dataMax = Math.max(...allStats.map((s) => s.max));
    const padding = Math.max(0.5, round((dataMax - dataMin) * 0.1));

    return {
      type: 'boxplot' as ChartType,
      data: {
        labels: [''],
        datasets: groups.map((label, i) => ({
          label,
          data: [allStats[i]],
        })),
      } as unknown as ChartData,
      options: {
        indexAxis: 'y',
        responsive: true,
        scales: {
          x: {
            min: round(dataMin - padding),
            max: round(dataMax + padding),
          },
        },
        plugins: {
          legend: { display: true },
          tooltip: {
            callbacks: {
              label: (item): string | string[] | void => {
                const p = item.raw as {
                  min: number;
                  q1: number;
                  median: number;
                  mean: number;
                  q3: number;
                  max: number;
                };
                return [
                  `Min: ${p.min}`,
                  `Q1: ${p.q1}`,
                  `Mediana: ${p.median}`,
                  `Media: ${p.mean}`,
                  `Q3: ${p.q3}`,
                  `Max: ${p.max}`,
                ];
              },
            },
          },
        },
      },
    };
  }

  /**
   * Returns a yellow-to-green color per teaching, scaled by its schede count.
   * Yellow (255, 200, 45) at `domain.min`, green (0, 121, 107) at `domain.max`.
   * Pass the domain of the whole year so that a filtered subset keeps the colours
   * it has in the unfiltered chart; without one the given counts are the domain.
   */
  private static buildSchedeColorGradient(
    schedeCounts: number[],
    domain: SchedeDomain | null = null,
  ): string[] {
    if (schedeCounts.length === 0) return [];

    const min = domain?.min ?? Math.min(...schedeCounts);
    const max = domain?.max ?? Math.max(...schedeCounts);
    const range = max - min;
    const yellow = [255, 200, 45] as const;
    const green = [0, 121, 107] as const;

    return schedeCounts.map((count) => {
      const t = range === 0 ? 1 : Math.min(1, Math.max(0, (count - min) / range));
      const r = Math.round(yellow[0] + (green[0] - yellow[0]) * t);
      const g = Math.round(yellow[1] + (green[1] - yellow[1]) * t);
      const b = Math.round(yellow[2] + (green[2] - yellow[2]) * t);
      return `rgba(${r}, ${g}, ${b}, 1)`;
    });
  }
}
