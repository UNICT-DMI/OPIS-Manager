import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { ActivatedRouteSnapshot, Navigation, Router, Route } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { RECREATE_ON_URL_EDIT, UrlDrivenReuseStrategy } from './url-driven-reuse.strategy';

const snapshot = (routeConfig: Route | null): ActivatedRouteSnapshot =>
  ({ routeConfig, data: routeConfig?.data ?? {} }) as unknown as ActivatedRouteSnapshot;

describe('UrlDrivenReuseStrategy', () => {
  const flagged: Route = { path: 'department/:depsName', data: { [RECREATE_ON_URL_EDIT]: true } };
  const plain: Route = { path: 'info' };

  const setup = (trigger: Navigation['trigger'] | null): UrlDrivenReuseStrategy => {
    const currentNavigation = signal(trigger ? ({ trigger } as Navigation) : null);
    TestBed.configureTestingModule({
      providers: [{ provide: Router, useValue: { currentNavigation } }],
    });
    return TestBed.inject(UrlDrivenReuseStrategy);
  };

  it('[REUSE]: reuses a flagged route on in-app navigation', () =>
    expect(setup('imperative').shouldReuseRoute(snapshot(flagged), snapshot(flagged))).toBe(true));

  it.each(['popstate', 'hashchange'] as const)(
    '[REUSE]: recreates a flagged route on %s navigation',
    (trigger) =>
      expect(setup(trigger).shouldReuseRoute(snapshot(flagged), snapshot(flagged))).toBe(false),
  );

  it('[REUSE]: keeps the default behaviour for routes without the flag', () =>
    expect(setup('popstate').shouldReuseRoute(snapshot(plain), snapshot(plain))).toBe(true));

  it('[REUSE]: never reuses across different routes', () =>
    expect(setup('imperative').shouldReuseRoute(snapshot(flagged), snapshot(plain))).toBe(false));
});
