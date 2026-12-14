import { ChangeDetectionStrategy, Component, computed, input, linkedSignal } from '@angular/core';

/**
 * Teacher photo hotlinked from the department website, or the initials when there is
 * none or it fails to load.
 */
@Component({
  selector: 'opis-docente-avatar',
  templateUrl: './docente-avatar.html',
  styleUrl: './docente-avatar.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[style.--avatar-size]': 'size()' },
})
export class DocenteAvatar {
  readonly nome = input.required<string>();
  readonly foto = input<string | null | undefined>(null);
  readonly size = input('3rem');

  protected readonly failed = linkedSignal({ source: this.foto, computation: () => false });

  protected readonly initials = computed(() =>
    this.nome()
      .split(/\s+/)
      .filter((word) => /\p{L}/u.test(word))
      .slice(0, 2)
      .map((word) => word.match(/\p{L}/u)![0].toUpperCase())
      .join(''),
  );
}
