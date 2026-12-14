import { SchedaOpis } from './opis-record.interface';
import { Teaching } from './teaching.interface';

export interface Docente {
  id: string;
  nome: string;
  varianti: string[];
  anni: string[];
  n_insegnamenti: number;
  /** Official photo on the department website, hotlinked; null when none was found. */
  foto: string | null;
}

export interface DocenteInsegnamento extends Omit<Teaching, 'schedeopis' | 'tipo' | 'assegn'> {
  schedeopis: SchedaOpis | null;
  cds: {
    id: number;
    unict_id: number;
    nome: string;
    classe: string;
    anno_accademico: string;
  } | null;
  dipartimento: {
    id: number;
    unict_id: number;
    nome: string;
    anno_accademico: string;
  } | null;
}

export interface DocenteDetail {
  id: string;
  nome: string;
  varianti: string[];
  foto: string | null;
  insegnamenti: DocenteInsegnamento[];
}
