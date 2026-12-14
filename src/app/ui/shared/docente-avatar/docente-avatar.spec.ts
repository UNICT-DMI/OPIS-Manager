import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DocenteAvatar } from './docente-avatar';

describe('DocenteAvatar', () => {
  let fixture: ComponentFixture<DocenteAvatar>;

  const render = async (nome: string, foto: string | null): Promise<HTMLElement> => {
    fixture.componentRef.setInput('nome', nome);
    fixture.componentRef.setInput('foto', foto);
    await fixture.whenStable();
    return fixture.nativeElement;
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [DocenteAvatar] });
    fixture = TestBed.createComponent(DocenteAvatar);
  });

  it('[AVATAR]: shows the photo, lazily loaded, with the name as alt text', async () => {
    const img = (await render('Allegra Dario', 'https://example.org/1.png')).querySelector('img')!;

    expect(img.getAttribute('src')).toBe('https://example.org/1.png');
    expect(img.alt).toBe('Foto di Allegra Dario');
    expect(img.getAttribute('loading')).toBe('lazy');
  });

  it('[AVATAR]: falls back to the initials without a photo', async () => {
    const el = await render("D'Amico Fabio", null);

    expect(el.querySelector('img')).toBeNull();
    expect(el.textContent!.trim()).toBe('DF');
  });

  it('[AVATAR]: falls back to the initials when the photo fails to load', async () => {
    const el = await render('Allegra Dario', 'https://example.org/missing.png');
    el.querySelector('img')!.dispatchEvent(new Event('error'));
    await fixture.whenStable();

    expect(el.querySelector('img')).toBeNull();
    expect(el.textContent!.trim()).toBe('AD');
  });
});
