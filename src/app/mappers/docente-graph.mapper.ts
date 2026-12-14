import { DocenteInsegnamento } from '@interfaces/docente.interface';
import { GraphView } from '@interfaces/graph-config.interface';
import { Teaching } from '@interfaces/teaching.interface';
import { GraphMapper } from '@mappers/graph.mapper';
import { MIN_VALID_SCHEDE } from '@values/opis-thresholds';
import { CdsYear } from '@services/docenti/docenti.service';
import { MeansPerYear } from '@c_types/means-graph.type';
import { ACADEMIC_YEARS, AcademicYear } from '@values/years';

export interface CdsChart {
  key: string;
  title: string;
  dipartimento: string;
  graph: GraphView;
}

/**
 * One "Per anno" bar chart per CdS the teacher taught in that year: a bar per teaching,
 * coloured on the whole CdS year like the department page, with the CdS mean line.
 */
export function toCdsCharts(
  rows: DocenteInsegnamento[],
  cdsYears: Record<number, CdsYear>,
  valuesOf: (rows: Teaching[]) => number[][],
  vIndex: 0 | 1 | 2,
): CdsChart[] {
  const byCds = new Map<number, DocenteInsegnamento[]>();
  for (const row of rows) {
    if (!row.cds || row.schedeopis?.domande == null) continue;
    byCds.set(row.cds.id, [...(byCds.get(row.cds.id) ?? []), row]);
  }

  return [...byCds].map(([cdsId, cdsRows]) => {
    const teachings = [...cdsRows].sort((a, b) =>
      a.nome.localeCompare(b.nome),
    ) as unknown as Teaching[];
    const cdsYear = cdsYears[cdsId];
    const values = valuesOf(teachings)[vIndex] ?? [];
    const graph = GraphMapper.toAcademicYearGraph(
      teachings,
      values,
      cdsYear?.means[vIndex] ?? null,
      vIndex,
      cdsYear ? GraphMapper.schedeDomain(cdsYear.teachings) : null,
    );
    // without this the first charts drawn on the page sometimes stay blank
    // same 0 to 10 axis on every card, so CdS cards can be compared at a glance
    graph.options = {
      ...graph.options,
      animation: false,
      scales: { ...graph.options?.scales, x: { beginAtZero: true, suggestedMax: 10 } },
    };
    const { cds, dipartimento } = cdsRows[0];

    return {
      key: String(cdsId),
      title: `(${cds!.classe}) ${cds!.nome}`,
      dipartimento: dipartimento?.nome ?? '',
      graph,
    };
  });
}

export type VSelection = 'all' | 0 | 1 | 2;

export interface CorsoDocente {
  key: string;
  nome: string;
  cds: string[];
  anni: string[];
  graph: GraphView | null;
}

const V_LABELS = ['V1', 'V2', 'V3'] as const;
const V_COLORS = ['--blue-900', '--red-900', '--sand-500'] as const;

function cssColor(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || '#555';
}

/**
 * One line chart per course of the teacher (same codice_gomp, module, channel and CdS across
 * years, like the department page's course trend): the teacher's V1/V2/V3 per year, and as
 * dashed lines the mean of the CdS that year.
 */
export function toCorsiDocente(
  insegnamenti: DocenteInsegnamento[],
  teacherMeans: (rows: DocenteInsegnamento[]) => MeansPerYear,
  cdsYears: Record<number, CdsYear>,
  selection: VSelection,
): CorsoDocente[] {
  const groups = new Map<string, DocenteInsegnamento[]>();
  for (const row of insegnamenti) {
    const key = [row.codice_gomp, row.nome_modulo ?? '', row.canale, row.cds?.unict_id].join('|');
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }

  return [...groups].map(([key, rows]) => {
    const first = rows[0];
    const anni = [...new Set(rows.map((r) => r.anno_accademico))].sort();
    const cds = [
      ...new Set(rows.filter((r) => r.cds).map((r) => `(${r.cds!.classe}) ${r.cds!.nome}`)),
    ];

    // below MIN_VALID_SCHEDE the formula yields 0, which is not a score
    const means = teacherMeans(
      rows.filter(
        (r) => r.schedeopis?.domande != null && r.schedeopis.totale_schede >= MIN_VALID_SCHEDE,
      ),
    );
    const years = (Object.keys(means) as AcademicYear[])
      .filter((y) => anni.includes(y) && means[y][0].some((v) => Number.isFinite(v) && v > 0))
      .sort((a, b) => ACADEMIC_YEARS.indexOf(a) - ACADEMIC_YEARS.indexOf(b));

    const cdsMeanOf = (year: string, v: number): number | null => {
      const row = rows.find((r) => r.anno_accademico === year && r.cds);
      return row ? (cdsYears[row.cds!.id]?.means[v] ?? null) : null;
    };

    const indexes = selection === 'all' ? [0, 1, 2] : [selection];
    const datasets = indexes.flatMap((v) => {
      const color = cssColor(V_COLORS[v]);
      return [
        {
          label: V_LABELS[v],
          data: years.map((y) => means[y][0][v]),
          borderColor: color,
          backgroundColor: color,
          pointRadius: 4,
        },
        {
          label: `Media CdS ${V_LABELS[v]}`,
          data: years.map((y) => cdsMeanOf(y, v)),
          borderColor: color,
          backgroundColor: color,
          borderDash: [6, 4],
          borderWidth: 1.5,
          pointRadius: 2,
          pointStyle: 'rectRot',
        },
      ];
    });

    return {
      key,
      nome: courseLabel(first),
      cds,
      anni,
      graph: years.length
        ? {
            type: 'line',
            heightPx: 260,
            data: { labels: years, datasets },
            options: {
              responsive: true,
              maintainAspectRatio: false,
              plugins: {
                legend: {
                  display: true,
                  labels: {
                    boxWidth: 18,
                    filter: (item) => !item.text.startsWith('Media CdS'),
                  },
                },
              },
            },
          }
        : null,
    };
  });
}

function courseLabel(row: DocenteInsegnamento): string {
  const base = row.nome_modulo ? `${row.nome} - ${row.nome_modulo}` : row.nome;
  return row.canale && row.canale !== 'no' ? `${base} (${row.canale})` : base;
}
