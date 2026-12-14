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
 * Course name for matching across years: uppercase, no accents, apostrophes or punctuation.
 * Catches "ALGORITMI E COMPLESSITA'" vs "ALGORITMI E COMPLESSITA " and the like.
 */
export function normalizeCourseName(name: string | null | undefined): string {
  return (name ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, ' ')
    .trim();
}

/**
 * Same course across years: same name in the same CdS. Codes are not reliable, a course can
 * get a new codice_gomp under the same name (FISICA in L-31 in 2021/22). The CdS unict_id
 * stays the same when its class label changes ("L-31" vs "L-31 R"). The code is only used
 * when there is no name.
 */
export function courseKey(row: DocenteInsegnamento): string {
  const name = normalizeCourseName(row.nome) || `#${row.codice_gomp}`;
  return `${name}|${row.cds?.unict_id ?? ''}`;
}

export const WHOLE_COURSE_LABEL = 'Corso intero';

const SERIES_POINT_STYLES = ['circle', 'triangle', 'rect', 'star', 'crossRot'] as const;

interface CourseSeries {
  label: string;
  means: MeansPerYear;
  years: string[];
}

/** One series per module, plus one for the years the course was not split into modules. */
function toSeries(
  rows: DocenteInsegnamento[],
  teacherMeans: (rows: DocenteInsegnamento[]) => MeansPerYear,
): CourseSeries[] {
  const byModule = new Map<string, DocenteInsegnamento[]>();
  for (const row of rows) {
    const key = normalizeCourseName(row.nome_modulo);
    byModule.set(key, [...(byModule.get(key) ?? []), row]);
  }

  return [...byModule]
    .map(([key, moduleRows]) => {
      // below MIN_VALID_SCHEDE the formula yields 0, which is not a score
      const means = teacherMeans(
        moduleRows.filter(
          (r) => r.schedeopis?.domande != null && r.schedeopis.totale_schede >= MIN_VALID_SCHEDE,
        ),
      );
      const anni = new Set(moduleRows.map((r) => r.anno_accademico));
      const years = (Object.keys(means) as AcademicYear[]).filter(
        (y) => anni.has(y) && means[y][0].some((v) => Number.isFinite(v) && v > 0),
      );
      const newest = moduleRows.reduce((a, b) => (b.anno_accademico > a.anno_accademico ? b : a));
      return { label: key ? newest.nome_modulo!.trim() : WHOLE_COURSE_LABEL, means, years };
    })
    .filter((series) => series.years.length)
    .sort(
      (a, b) =>
        [...a.years].sort()[0].localeCompare([...b.years].sort()[0]) ||
        a.label.localeCompare(b.label),
    );
}

/**
 * A course with no modules whose name matches a module of another course in the same CdS
 * joins that course as that module's line: COMPUTER VISION became the COMPUTER VISION module
 * of COMPUTER VISION E LABORATORIO in LM-18. Skipped when modules of several courses match, or
 * when the course and the module were taught in the same year.
 */
function mergeIntoModules(groups: Map<string, DocenteInsegnamento[]>): void {
  for (const [key, rows] of [...groups]) {
    if (rows.some((r) => r.nome_modulo?.trim())) continue;
    const name = normalizeCourseName(rows[0].nome);
    const cds = rows[0].cds?.unict_id;
    if (!name) continue;

    const targets = [...groups].filter(
      ([otherKey, otherRows]) =>
        otherKey !== key &&
        otherRows[0].cds?.unict_id === cds &&
        otherRows.some((r) => normalizeCourseName(r.nome_modulo) === name),
    );
    if (targets.length !== 1) continue;

    const [targetKey, targetRows] = targets[0];
    const moduleRows = targetRows.filter((r) => normalizeCourseName(r.nome_modulo) === name);
    // taught in the same year as the module, it's a separate course and not an earlier name
    const moduleYears = new Set(moduleRows.map((r) => r.anno_accademico));
    if (rows.some((r) => moduleYears.has(r.anno_accademico))) continue;

    // the moved rows take the target's names, so the card keeps the target's title
    const newest = targetRows.reduce((a, b) => (b.anno_accademico > a.anno_accademico ? b : a));
    const moved = rows.map((r) => ({
      ...r,
      nome: newest.nome,
      nome_modulo: moduleRows[0].nome_modulo,
    }));
    groups.set(targetKey, [...targetRows, ...moved]);
    groups.delete(key);
  }
}

/**
 * One line chart per course of the teacher (see courseKey): the teacher's V1/V2/V3 per year,
 * one line per module when the course is split, and as dashed lines the mean of the CdS that
 * year. Channels are pooled, since a teacher's channel label often changes from year to year.
 */
export function toCorsiDocente(
  insegnamenti: DocenteInsegnamento[],
  teacherMeans: (rows: DocenteInsegnamento[]) => MeansPerYear,
  cdsYears: Record<number, CdsYear>,
  selection: VSelection,
): CorsoDocente[] {
  const groups = new Map<string, DocenteInsegnamento[]>();
  for (const row of insegnamenti) {
    const key = courseKey(row);
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  mergeIntoModules(groups);

  return [...groups].map(([key, rows]) => {
    const newest = rows.reduce((a, b) => (b.anno_accademico > a.anno_accademico ? b : a));
    const anni = [...new Set(rows.map((r) => r.anno_accademico))].sort();
    const cds = [
      ...new Set(rows.filter((r) => r.cds).map((r) => `(${r.cds!.classe}) ${r.cds!.nome.trim()}`)),
    ];

    const series = toSeries(rows, teacherMeans);
    const split = series.length > 1;
    const years = [...new Set(series.flatMap((s) => s.years))].sort(
      (a, b) =>
        ACADEMIC_YEARS.indexOf(a as AcademicYear) - ACADEMIC_YEARS.indexOf(b as AcademicYear),
    );

    const cdsMeanOf = (year: string, v: number): number | null => {
      const row = rows.find((r) => r.anno_accademico === year && r.cds);
      return row ? (cdsYears[row.cds!.id]?.means[v] ?? null) : null;
    };

    const indexes = selection === 'all' ? [0, 1, 2] : [selection];
    const datasets = indexes.flatMap((v) => {
      const color = cssColor(V_COLORS[v]);
      return [
        ...series.map((s, i) => ({
          label: split ? `${V_LABELS[v]} · ${s.label}` : V_LABELS[v],
          data: years.map((y) => (s.years.includes(y) ? s.means[y as AcademicYear][0][v] : null)),
          borderColor: color,
          backgroundColor: color,
          pointRadius: 4,
          pointStyle: SERIES_POINT_STYLES[i % SERIES_POINT_STYLES.length],
          spanGaps: true,
        })),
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
      // a single module keeps its name in the title, since there is no legend entry to show it
      nome:
        series.length === 1 && series[0].label !== WHOLE_COURSE_LABEL
          ? `${newest.nome.trim()} - ${series[0].label}`
          : newest.nome.trim(),
      cds,
      anni,
      graph: years.length
        ? {
            type: 'line',
            heightPx: split ? 340 : 260,
            data: { labels: years, datasets },
            options: {
              responsive: true,
              maintainAspectRatio: false,
              plugins: {
                legend: {
                  display: true,
                  labels: {
                    boxWidth: split ? 8 : 18,
                    boxHeight: split ? 8 : undefined,
                    usePointStyle: split,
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
