import { vi } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { VInfo } from './v-info';

describe('VInfo', () => {
  let fixture: ComponentFixture<VInfo>;

  beforeEach(async () => {
    TestBed.configureTestingModule({ imports: [VInfo], providers: [provideRouter([])] });
    fixture = TestBed.createComponent(VInfo);
    document.body.appendChild(fixture.nativeElement);
    await fixture.whenStable();
  });

  afterEach(() => {
    fixture.nativeElement.remove();
    vi.restoreAllMocks();
  });

  it('[V-INFO]: explains V1, V2 and V3 on hover, focus and click', async () => {
    const page: HTMLElement = fixture.nativeElement;
    const wrapper = page.querySelector<HTMLElement>('.v-info')!;
    const button = page.querySelector<HTMLButtonElement>('.v-info-btn')!;
    const panel = (): HTMLElement => page.querySelector<HTMLElement>('.v-info-panel')!;
    const render = async (): Promise<void> => {
      await fixture.whenStable();
      fixture.detectChanges();
    };

    expect(panel().hidden).toBe(true);
    expect(panel().querySelector('a')!.getAttribute('href')).toContain('/formula');

    wrapper.dispatchEvent(new MouseEvent('mouseenter'));
    await render();
    expect(panel().hidden).toBe(false);
    expect(button.getAttribute('aria-expanded')).toBe('true');

    vi.useFakeTimers();
    wrapper.dispatchEvent(new MouseEvent('mouseleave'));
    vi.advanceTimersByTime(300);
    vi.useRealTimers();
    await render();
    expect(panel().hidden).toBe(true);

    button.click();
    await render();
    wrapper.dispatchEvent(new MouseEvent('mouseleave'));
    await render();
    expect(panel().hidden).toBe(false);

    button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await render();
    expect(panel().hidden).toBe(true);

    button.dispatchEvent(new FocusEvent('focus'));
    await render();
    expect(panel().hidden).toBe(false);
    const link = panel().querySelector('a')!;
    link.focus();
    link.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await render();
    expect(panel().hidden).toBe(true);
    expect(document.activeElement).toBe(button);

    button.dispatchEvent(new FocusEvent('focus'));
    await render();
    vi.useFakeTimers();
    button.dispatchEvent(
      new FocusEvent('focusout', { bubbles: true, relatedTarget: document.body }),
    );
    vi.advanceTimersByTime(300);
    vi.useRealTimers();
    await render();
    expect(panel().hidden).toBe(true);
  });

  it('[V-INFO]: moves the panel left when it would run past the viewport', async () => {
    const panel = (): HTMLElement => fixture.nativeElement.querySelector('.v-info-panel');
    const button = fixture.nativeElement.querySelector('.v-info-btn') as HTMLButtonElement;
    const viewport = document.documentElement.clientWidth || 1024;
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(viewport);

    vi.spyOn(button, 'getBoundingClientRect').mockReturnValue({ left: 20 } as DOMRect);
    button.click();
    await fixture.whenStable();
    expect(panel().style.left).toBe('0px');

    button.click();
    vi.spyOn(button, 'getBoundingClientRect').mockReturnValue({ left: viewport - 30 } as DOMRect);
    button.click();
    await fixture.whenStable();
    const left = parseFloat(panel().style.left);
    expect(left).toBeLessThan(0);
    expect(viewport - 30 + left).toBeGreaterThanOrEqual(8);
  });
});
