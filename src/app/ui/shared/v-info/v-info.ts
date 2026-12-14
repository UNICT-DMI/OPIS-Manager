import { ChangeDetectionStrategy, Component, ElementRef, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconComponent } from '@shared-ui/icon/icon';

let nextId = 0;

/**
 * ⓘ button that explains V1, V2 and V3 and links to the Formula page. Hover and focus open it
 * for a peek; a click or tap pins it open until clicked again, so touch screens can use it too.
 */
@Component({
  selector: 'opis-v-info',
  imports: [RouterLink, IconComponent],
  templateUrl: './v-info.html',
  styleUrl: './v-info.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VInfo {
  protected readonly panelId = `v-info-panel-${nextId++}`;
  protected readonly open = signal(false);
  /** Panel offset from the button, in px, so the panel stays inside the viewport. */
  protected readonly shift = signal(0);
  private readonly _button = viewChild.required<ElementRef<HTMLElement>>('button');
  private _pinned = false;
  private _timer: ReturnType<typeof setTimeout> | undefined;

  protected show(): void {
    clearTimeout(this._timer);
    this.openPanel();
  }

  /** Small delay so the pointer can move from the icon into the panel and reach the link. */
  protected hideSoon(): void {
    if (this._pinned) return;
    clearTimeout(this._timer);
    this._timer = setTimeout(() => this.open.set(false), 250);
  }

  protected toggle(): void {
    clearTimeout(this._timer);
    this._pinned = !this._pinned;
    if (this._pinned) this.openPanel();
    else this.open.set(false);
  }

  protected close(): void {
    clearTimeout(this._timer);
    this._pinned = false;
    this.open.set(false);
  }

  // The button can sit anywhere in a row that wraps on small screens, so no fixed side fits:
  // the panel opens rightwards and moves left only as much as the viewport needs.
  private openPanel(): void {
    const margin = 8;
    const viewport = document.documentElement.clientWidth;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    // matches max-width: min(22rem, 80vw) in v-info.scss, where vw includes the scrollbar
    const width = Math.min(22 * rem, 0.8 * window.innerWidth);
    const { left } = this._button().nativeElement.getBoundingClientRect();
    const overflow = left + width + margin - viewport;
    this.shift.set(overflow > 0 ? Math.max(-overflow, margin - left) : 0);
    this.open.set(true);
  }

  protected onFocusOut(event: FocusEvent): void {
    const wrapper = event.currentTarget as HTMLElement;
    if (wrapper.contains(event.relatedTarget as Node | null)) return;
    this._pinned = false;
    this.hideSoon();
  }
}
