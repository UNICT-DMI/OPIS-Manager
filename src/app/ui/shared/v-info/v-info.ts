import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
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
  private _pinned = false;
  private _timer: ReturnType<typeof setTimeout> | undefined;

  protected show(): void {
    clearTimeout(this._timer);
    this.open.set(true);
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
    this.open.set(this._pinned);
  }

  protected close(): void {
    clearTimeout(this._timer);
    this._pinned = false;
    this.open.set(false);
  }

  protected onFocusOut(event: FocusEvent): void {
    const wrapper = event.currentTarget as HTMLElement;
    if (wrapper.contains(event.relatedTarget as Node | null)) return;
    this._pinned = false;
    this.hideSoon();
  }
}
