import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DocenteInsegnamento } from '@interfaces/docente.interface';
import { DocentiService } from '@services/docenti/docenti.service';
import { IconComponent } from '@shared-ui/icon/icon';
import { Loader } from '@shared-ui/loader/loader';
import { map } from 'rxjs';

interface InsegnamentiPerAnno {
  anno: string;
  insegnamenti: DocenteInsegnamento[];
}

@Component({
  selector: 'opis-docente',
  imports: [RouterLink, Loader, IconComponent],
  templateUrl: './docente.html',
  styleUrl: './docente.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocentePageComponent {
  private readonly _id = toSignal(
    inject(ActivatedRoute).paramMap.pipe(map((params) => params.get('id'))),
    { initialValue: null },
  );

  protected readonly docente = inject(DocentiService).getDocente(this._id);

  protected readonly notFound = computed(() => {
    // the resource wraps non-Error values such as HttpErrorResponse, keeping them in `cause`
    const error = this.docente.error();
    const cause = error?.cause ?? error;
    return cause instanceof HttpErrorResponse && cause.status === 404;
  });

  protected readonly otherSpellings = computed(() => {
    const docente = this.docente.hasValue() ? this.docente.value() : null;
    if (!docente) return [];
    return docente.varianti.filter((variante) => variante !== docente.nome);
  });

  /** Insegnamenti grouped by academic year, keeping the API order (newest first). */
  protected readonly byYear = computed<InsegnamentiPerAnno[]>(() => {
    const groups = new Map<string, DocenteInsegnamento[]>();
    const docente = this.docente.hasValue() ? this.docente.value() : null;
    for (const insegnamento of docente?.insegnamenti ?? []) {
      const list = groups.get(insegnamento.anno_accademico) ?? [];
      list.push(insegnamento);
      groups.set(insegnamento.anno_accademico, list);
    }
    return [...groups].map(([anno, insegnamenti]) => ({ anno, insegnamenti }));
  });
}
