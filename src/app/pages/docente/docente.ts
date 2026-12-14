import { DocenteAvatar } from '@shared-ui/docente-avatar/docente-avatar';
import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DocenteInsegnamento } from '@interfaces/docente.interface';
import { DocentiService } from '@services/docenti/docenti.service';
import {
  CorsoDocente,
  toCdsCharts,
  toCorsiDocente,
  VSelection,
} from '@mappers/docente-graph.mapper';
import { GraphView } from '@interfaces/graph-config.interface';
import { Graph } from '@shared-ui/graph/graph';
import { IconComponent } from '@shared-ui/icon/icon';
import { Loader } from '@shared-ui/loader/loader';
import { map } from 'rxjs';

interface InsegnamentiPerAnno {
  anno: string;
  insegnamenti: DocenteInsegnamento[];
}

@Component({
  selector: 'opis-docente',
  imports: [DocenteAvatar, RouterLink, Loader, IconComponent, Graph],
  templateUrl: './docente.html',
  styleUrl: './docente.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocentePageComponent {
  private readonly _id = toSignal(
    inject(ActivatedRoute).paramMap.pipe(map((params) => params.get('id'))),
    { initialValue: null },
  );

  private readonly _service = inject(DocentiService);
  protected readonly docente = this._service.getDocente(this._id);

  private readonly _cdsIds = computed(() => {
    const docente = this.docente.hasValue() ? this.docente.value() : null;
    const ids = (docente?.insegnamenti ?? [])
      .filter((i) => i.cds)
      .map((i) => String(i.cds!.unict_id));
    return [...new Set(ids)].sort().join(',');
  });
  protected readonly cdsYears = this._service.getCdsYears(this._cdsIds);

  /** Years with at least one evaluated course, newest first. */
  protected readonly chartYears = computed(() => {
    const docente = this.docente.hasValue() ? this.docente.value() : null;
    const years = (docente?.insegnamenti ?? [])
      .filter((i) => i.schedeopis?.domande != null)
      .map((i) => i.anno_accademico);
    return [...new Set(years)].sort().reverse();
  });
  protected readonly selectedYear = linkedSignal(() => this.chartYears()[0] ?? null);
  protected readonly vSelection = signal<VSelection>('all');
  protected readonly vOptions: { value: VSelection; label: string }[] = [
    { value: 'all', label: 'Tutti' },
    { value: 0, label: 'V1' },
    { value: 1, label: 'V2' },
    { value: 2, label: 'V3' },
  ];
  protected readonly view = signal<'bars' | 'lines'>('bars');

  protected readonly vInfoOpen = signal(false);
  private _vInfoTimer: ReturnType<typeof setTimeout> | undefined;

  protected openVInfo(): void {
    clearTimeout(this._vInfoTimer);
    this.vInfoOpen.set(true);
  }

  /** Small delay so the pointer can move from the icon into the panel and reach the link. */
  protected closeVInfoSoon(): void {
    if (this._vInfoPinned) return;
    clearTimeout(this._vInfoTimer);
    this._vInfoTimer = setTimeout(() => this.vInfoOpen.set(false), 250);
  }

  // Hover and focus open it for a peek; a click or tap pins it open until clicked again,
  // so touch screens (no hover) can use it too.
  private _vInfoPinned = false;

  protected toggleVInfo(): void {
    clearTimeout(this._vInfoTimer);
    this._vInfoPinned = !this._vInfoPinned;
    this.vInfoOpen.set(this._vInfoPinned);
  }

  protected closeVInfo(): void {
    clearTimeout(this._vInfoTimer);
    this._vInfoPinned = false;
    this.vInfoOpen.set(false);
  }

  protected onVInfoFocusOut(event: FocusEvent): void {
    const wrapper = event.currentTarget as HTMLElement;
    if (wrapper.contains(event.relatedTarget as Node | null)) return;
    this._vInfoPinned = false;
    this.closeVInfoSoon();
  }

  /** In the bar view "Tutti" shows one chart per V, one under the other. */
  private readonly _barIndexes = computed<(0 | 1 | 2)[]>(() => {
    const v = this.vSelection();
    return v === 'all' ? [0, 1, 2] : [v];
  });

  protected readonly corsi = computed(() => {
    const docente = this.docente.hasValue() ? this.docente.value() : null;
    if (!docente || !this.cdsYears.hasValue()) return [];
    // courses with no valid OPIS year are in the course list below, not worth an empty card
    return toCorsiDocente(
      docente.insegnamenti,
      (rows) => this._service.meansOf(rows.map((r) => r.schedeopis!)),
      this.cdsYears.value() ?? {},
      this.vSelection(),
    ).filter((corso): corso is CorsoDocente & { graph: GraphView } => corso.graph !== null);
  });

  protected readonly charts = computed(() => {
    const docente = this.docente.hasValue() ? this.docente.value() : null;
    const year = this.selectedYear();
    if (!docente || !year || !this.cdsYears.hasValue()) return [];
    const rows = docente.insegnamenti.filter((i) => i.anno_accademico === year);
    const perV = this._barIndexes().map((v) =>
      toCdsCharts(
        rows,
        this.cdsYears.value() ?? {},
        (teachings) => this._service.valuesOf(teachings.map((t) => t.schedeopis)),
        v,
      ),
    );
    // one entry per CdS, holding its chart for each selected V
    return perV[0].map((chart, i) => ({
      ...chart,
      graphs: perV.map((charts, k) => ({ v: this._barIndexes()[k], graph: charts[i].graph })),
    }));
  });

  protected readonly notFound = computed(() => {
    // the resource wraps non-Error values such as HttpErrorResponse, keeping them in `cause`
    const error = this.docente.error();
    const cause = error?.cause ?? error;
    return cause instanceof HttpErrorResponse && cause.status === 404;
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
