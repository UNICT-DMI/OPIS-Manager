import { MeansPerYear } from '@c_types/means-graph.type';
import { DocenteInsegnamento } from '@interfaces/docente.interface';
import { exampleDocenteDetail } from '@mocks/docente-mock';
import { exampleSchedaOpis } from '@mocks/scheda-mock';
import {
  courseKey,
  normalizeCourseName,
  toCorsiDocente,
  WHOLE_COURSE_LABEL,
} from './docente-graph.mapper';

const base = exampleDocenteDetail.insegnamenti[0];
const row = (
  anno: string,
  canale: string,
  totale: number,
  cds = base.cds!,
): DocenteInsegnamento => ({
  ...base,
  anno_accademico: anno,
  canale,
  cds,
  schedeopis: { ...exampleSchedaOpis, anno_accademico: anno, totale_schede: totale },
});

/** Fake teacher means: the year's V1 is the total of its schede, so pooling is visible. */
const sumOfSchede = (rows: DocenteInsegnamento[]): MeansPerYear =>
  Object.fromEntries(
    [...new Set(rows.map((r) => r.anno_accademico))].map((year) => {
      const total = rows
        .filter((r) => r.anno_accademico === year)
        .reduce((sum, r) => sum + r.schedeopis!.totale_schede, 0);
      return [year, [[total, total, total], []]];
    }),
  ) as unknown as MeansPerYear;

const course = (
  anno: string,
  codice_gomp: number,
  nome: string,
  nome_modulo: string | null,
  totale: number,
  cds = base.cds!,
): DocenteInsegnamento => ({ ...row(anno, 'no', totale, cds), codice_gomp, nome, nome_modulo });

describe('normalizeCourseName', () => {
  it('[DOCENTE-GRAPH]: ignores case, accents, apostrophes and extra spaces', () => {
    expect(normalizeCourseName("ALGORITMI E COMPLESSITA'")).toBe('ALGORITMI E COMPLESSITA');
    expect(normalizeCourseName('Algoritmi e complessità ')).toBe('ALGORITMI E COMPLESSITA');
    expect(normalizeCourseName("TEORIA DELL'INFORMAZIONE")).toBe('TEORIA DELL INFORMAZIONE');
    expect(normalizeCourseName('  ANALISI   I - (A-L) ')).toBe('ANALISI I A L');
    expect(normalizeCourseName(null)).toBe('');
  });
});

describe('courseKey', () => {
  const l31 = { ...base.cds!, unict_id: 346, classe: 'L-31' };
  const l31r = { ...l31, id: 2, classe: 'L-31 R' };
  const l9 = { ...base.cds!, id: 3, unict_id: 350, classe: 'L-9' };

  it('[DOCENTE-GRAPH]: matches a course across a new code and a new class label', () => {
    expect(courseKey(course('2020/2021', 1002923, 'FISICA', null, 10, l31))).toBe(
      courseKey(course('2021/2022', 1008059, 'FISICA', null, 10, l31r)),
    );
  });

  it('[DOCENTE-GRAPH]: keeps the same name in two CdS apart', () => {
    expect(courseKey(course('2020/2021', 1, 'ELETTROTECNICA', null, 10, l31))).not.toBe(
      courseKey(course('2020/2021', 1, 'ELETTROTECNICA', null, 10, l9)),
    );
  });

  it('[DOCENTE-GRAPH]: falls back to the code without a name', () => {
    expect(courseKey(course('2020/2021', 42, '', null, 10, l31))).toBe('#42|346');
  });
});

describe('toCorsiDocente', () => {
  it('[DOCENTE-GRAPH]: draws one card per course, a line per module and one for the unsplit years', () => {
    const corsi = toCorsiDocente(
      [
        course(
          '2024/2025',
          1015928,
          'INTERAZIONE E MULTIMEDIA E LABORATORIO',
          'INTERAZIONE E MULTIMEDIA',
          9,
        ),
        course('2022/2023', 1015928, 'INTERAZIONE E MULTIMEDIA E LABORATORIO', 'LABORATORIO', 7),
        course(
          '2022/2023',
          1015928,
          'INTERAZIONE E MULTIMEDIA E LABORATORIO',
          'INTERAZIONE E MULTIMEDIA',
          8,
        ),
        course('2020/2021', 1015928, 'INTERAZIONE E MULTIMEDIA E LABORATORIO', null, 6),
      ],
      sumOfSchede,
      {},
      0,
    );

    expect(corsi).toHaveLength(1);
    const { labels, datasets } = corsi[0].graph!.data;
    expect(labels).toEqual(['2020/2021', '2022/2023', '2024/2025']);
    expect(datasets.map((d) => [d.label, d.data])).toEqual([
      [`V1 · ${WHOLE_COURSE_LABEL}`, [6, null, null]],
      ['V1 · INTERAZIONE E MULTIMEDIA', [null, 8, 9]],
      ['V1 · LABORATORIO', [null, 7, null]],
      ['Media CdS V1', [null, null, null]],
    ]);
  });

  it('[DOCENTE-GRAPH]: draws the CdS mean once per V across every year of the course', () => {
    const cdsYears = { [base.cds!.id]: { id: base.cds!.id, means: [7, 7.5, 8], teachings: [] } };
    const corsi = toCorsiDocente(
      [course('2024/2025', 1, 'CORSO', 'A', 9), course('2023/2024', 1, 'CORSO', null, 8)],
      sumOfSchede,
      cdsYears,
      'all',
    );

    const cdsLines = corsi[0].graph!.data.datasets.filter((d) => d.label!.startsWith('Media CdS'));
    expect(cdsLines.map((d) => [d.label, d.data])).toEqual([
      ['Media CdS V1', [7, 7]],
      ['Media CdS V2', [7.5, 7.5]],
      ['Media CdS V3', [8, 8]],
    ]);
  });

  it('[DOCENTE-GRAPH]: moves a course into the module of the same name of another course', () => {
    const corsi = toCorsiDocente(
      [
        course('2023/2024', 9796006, 'COMPUTER VISION E LABORATORIO', 'COMPUTER VISION', 9),
        course('2022/2023', 9796006, 'COMPUTER VISION E LABORATORIO', 'COMPUTER VISION', 8),
        course('2020/2021', 1014421, 'COMPUTER VISION', null, 7),
      ],
      sumOfSchede,
      {},
      0,
    );

    expect(corsi.map((c) => c.nome)).toEqual(['COMPUTER VISION E LABORATORIO - COMPUTER VISION']);
    expect(corsi[0].graph!.data.labels).toEqual(['2020/2021', '2022/2023', '2023/2024']);
    expect(corsi[0].graph!.data.datasets[0].data).toEqual([7, 8, 9]);
  });

  it('[DOCENTE-GRAPH]: keeps a course apart when the matching module is in another CdS or in several courses', () => {
    const otherCds = { ...base.cds!, id: 99, unict_id: 999 };
    const apart = (rows: DocenteInsegnamento[]): string[] =>
      toCorsiDocente(rows, sumOfSchede, {}, 0).map((c) => c.nome);

    expect(
      apart([
        course('2023/2024', 1, 'VISION E LABORATORIO', 'VISION', 9, otherCds),
        course('2020/2021', 2, 'VISION', null, 7),
      ]),
    ).toEqual(['VISION E LABORATORIO - VISION', 'VISION']);
    expect(
      apart([
        course('2023/2024', 1, 'VISION E LABORATORIO', 'VISION', 9),
        course('2023/2024', 3, 'VISION AVANZATA', 'VISION', 8),
        course('2020/2021', 2, 'VISION', null, 7),
      ]),
    ).toEqual(['VISION E LABORATORIO - VISION', 'VISION AVANZATA - VISION', 'VISION']);
  });

  it('[DOCENTE-GRAPH]: keeps a course apart when it was taught in the same year as the module', () => {
    const corsi = toCorsiDocente(
      [
        course('2023/2024', 1, 'ODONTOIATRIA RESTAURATIVA', 'ODONTOIATRIA CONSERVATIVA', 9),
        course('2023/2024', 2, 'ODONTOIATRIA CONSERVATIVA', null, 7),
        course('2020/2021', 2, 'ODONTOIATRIA CONSERVATIVA', null, 6),
      ],
      sumOfSchede,
      {},
      0,
    );

    expect(corsi.map((c) => c.nome)).toEqual([
      'ODONTOIATRIA RESTAURATIVA - ODONTOIATRIA CONSERVATIVA',
      'ODONTOIATRIA CONSERVATIVA',
    ]);
  });

  it('[DOCENTE-GRAPH]: keeps the title of the course with modules when the merged one is newer', () => {
    const corsi = toCorsiDocente(
      [
        course('2024/2025', 2, 'TECNOLOGIA FARMACEUTICA', null, 8),
        course(
          '2023/2024',
          1,
          'TECNOLOGIA FARMACEUTICA E VEICOLAZIONE',
          'TECNOLOGIA FARMACEUTICA',
          9,
        ),
        course('2022/2023', 2, 'TECNOLOGIA FARMACEUTICA', null, 7),
      ],
      sumOfSchede,
      {},
      0,
    );

    expect(corsi.map((c) => c.nome)).toEqual([
      'TECNOLOGIA FARMACEUTICA E VEICOLAZIONE - TECNOLOGIA FARMACEUTICA',
    ]);
    expect(corsi[0].graph!.data.datasets[0].data).toEqual([7, 9, 8]);
  });

  it('[DOCENTE-GRAPH]: names the module in the title when the teacher has only one', () => {
    const corsi = toCorsiDocente(
      [course('2024/2025', 1, 'CORSO E LABORATORIO', 'LABORATORIO', 9)],
      sumOfSchede,
      {},
      0,
    );

    expect(corsi[0].nome).toBe('CORSO E LABORATORIO - LABORATORIO');
    expect(corsi[0].graph!.data.datasets[0].label).toBe('V1');
  });

  it('[DOCENTE-GRAPH]: merges spelling variants and a new code of the same course', () => {
    const corsi = toCorsiDocente(
      [
        course('2022/2023', 1008059, 'FISICA', null, 10),
        course('2020/2021', 1002923, 'FISICA ', null, 8),
        course('2019/2020', 72368, "ALGORITMI E COMPLESSITA'", null, 6),
        course('2018/2019', 72368, 'ALGORITMI E COMPLESSITA ', null, 7),
      ],
      sumOfSchede,
      {},
      0,
    );

    expect(corsi.map((c) => [c.nome, c.graph!.data.labels])).toEqual([
      ['FISICA', ['2020/2021', '2022/2023']],
      ["ALGORITMI E COMPLESSITA'", ['2018/2019', '2019/2020']],
    ]);
    expect(corsi[0].graph!.data.datasets[0].label).toBe('V1');
  });

  it('[DOCENTE-GRAPH]: keeps one trend across channel changes, split by CdS', () => {
    const otherCds = { ...base.cds!, id: 99, unict_id: 999, nome: 'Matematica' };
    const sameCdsSpace = { ...base.cds!, nome: 'Informatica ' };
    const corsi = toCorsiDocente(
      [
        row('2023/2024', '1', 10, sameCdsSpace),
        row('2024/2025', '2', 12),
        row('2024/2025', 'no', 8, otherCds),
      ],
      sumOfSchede,
      {},
      0,
    );

    expect(corsi.map((c) => c.nome)).toEqual(['AUDIO PROCESSING', 'AUDIO PROCESSING']);
    expect(corsi.map((c) => c.cds)).toEqual([['(L-31) Informatica'], ['(L-31) Matematica']]);
    expect(corsi[0].graph!.data.labels).toEqual(['2023/2024', '2024/2025']);
  });

  it('[DOCENTE-GRAPH]: leaves sections under the minimum schede out of the year', () => {
    const corsi = toCorsiDocente(
      [row('2024/2025', '1', 12), row('2024/2025', '2', 2), row('2023/2024', '1', 3)],
      sumOfSchede,
      {},
      0,
    );

    expect(corsi[0].graph!.data.labels).toEqual(['2024/2025']);
    expect(corsi[0].graph!.data.datasets[0].data).toEqual([12]);
  });
});
