import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { DepCard } from './dep-card';
import { signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { By } from '@angular/platform-browser';
import { exampleDepartment } from '@mocks/department-mock';

describe('DepCard', () => {
  let fixture: ComponentFixture<DepCard>;

  const mockActivatedRoute = {
    params: signal({}),
    queryParams: signal({}),
    snapshot: {
      params: {},
      queryParams: {},
    },
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DepCard],
      providers: [{ provide: ActivatedRoute, useValue: mockActivatedRoute }],
    }).compileComponents();

    fixture = TestBed.createComponent(DepCard);
    fixture.componentRef.setInput('department', exampleDepartment);
    fixture.detectChanges();
  });

  it('[CARD_DEPARTMENT]: Created', () => expect(fixture.componentInstance).toBeTruthy());

  it('[CARD_DEPARTMENT]: trackSelection does not write to localStorage', () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => undefined);
    fixture.componentInstance['trackSelection']();
    expect(spy).not.toHaveBeenCalled();
  });

  it('[CARD_DEPARTMENT]: ngOnInit computes a slug detailUrl from the department name', () => {
    expect(fixture.componentInstance['detailUrl']).toBe('/agricoltura_alimentazione_e_ambiente');
  });

  it('[CARD_DEPARTMENT]: link carries the department academic year as aa', () => {
    const link = fixture.debugElement.query(By.directive(RouterLink)).injector.get(RouterLink);
    expect(link.queryParams).toEqual({ aa: exampleDepartment.anno_accademico });
  });
});
