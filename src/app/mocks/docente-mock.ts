import { Docente, DocenteDetail } from '@interfaces/docente.interface';

export const exampleDocenti: Docente[] = [
  {
    id: 'allegra-dario',
    nome: 'Allegra Dario',
    varianti: ['ALLEGRA DARIO', 'DARIO ALLEGRA'],
    anni: ['2018/2019', '2024/2025'],
    n_insegnamenti: 18,
    foto: 'https://web.dmi.unict.it/foto_docenti/115.png',
  },
  {
    id: 'allegra-stefania',
    nome: 'Allegra Stefania',
    varianti: ['ALLEGRA STEFANIA'],
    anni: ['2024/2025'],
    n_insegnamenti: 1,
    foto: null,
  },
  {
    id: 'damico-fabio',
    nome: "D'Amico Fabio",
    varianti: ["D'AMICO FABIO"],
    anni: ['2016/2017', '2017/2018'],
    n_insegnamenti: 2,
    foto: null,
  },
];

const cds = { id: 10, unict_id: 346, nome: 'Informatica', classe: 'L-31', anno_accademico: '' };
const dipartimento = {
  id: 20,
  unict_id: 190141,
  nome: 'MATEMATICA E INFORMATICA',
  anno_accademico: '',
};

const baseInsegnamento = {
  codice_gomp: 1014444,
  anno: '',
  semestre: '',
  cfu: '',
  docente: 'ALLEGRA DARIO',
  id_modulo: 0,
  ssd: '',
  id_cds: 10,
  schedeopis: null,
  cds,
  dipartimento,
};

export const exampleDocenteDetail: DocenteDetail = {
  id: 'allegra-dario',
  nome: 'Allegra Dario',
  varianti: ['ALLEGRA DARIO', 'DARIO ALLEGRA'],
  foto: 'https://web.dmi.unict.it/foto_docenti/115.png',
  insegnamenti: [
    {
      ...baseInsegnamento,
      id: 1,
      nome: 'AUDIO PROCESSING',
      anno_accademico: '2024/2025',
      canale: '2',
      nome_modulo: '',
    },
    {
      ...baseInsegnamento,
      id: 2,
      nome: 'INTERAZIONE E MULTIMEDIA',
      anno_accademico: '2024/2025',
      canale: 'no',
      nome_modulo: 'LABORATORIO',
    },
    {
      ...baseInsegnamento,
      id: 3,
      nome: 'MULTIMEDIA',
      anno_accademico: '2018/2019',
      canale: 'no',
      nome_modulo: '',
      cds: null,
      dipartimento: null,
    },
  ],
};
