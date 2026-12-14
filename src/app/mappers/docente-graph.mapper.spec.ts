import { MeansPerYear } from '@c_types/means-graph.type';
import { DocenteInsegnamento } from '@interfaces/docente.interface';
import { exampleDocenteDetail } from '@mocks/docente-mock';
import { exampleSchedaOpis } from '@mocks/scheda-mock';
import { toCorsiDocente } from './docente-graph.mapper';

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

describe('toCorsiDocente', () => {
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
