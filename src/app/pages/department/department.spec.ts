import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter, Router } from '@angular/router';
import { exampleCDS } from '@mocks/cds-mock';
import { exampleDepartment } from '@mocks/department-mock';
import { CdsService } from '@services/cds/cds.service';
import { DepartmentsService } from '@services/departments/departments.service';
import { GraphService } from '@services/graph/graph.service';
import { QuestionService } from '@services/questions/questions.service';
import { TeachingService } from '@services/teachings/teachings.service';
import { CdsSelectedSection } from '@sections/cds-selected-section/cds-selected-section';
import { Disclaimers } from '@cards/disclaimer/disclaimers';
import { NO_CHOICE_CDS } from '@values/no-choice-cds';
import { describe, expect, it, vi } from 'vitest';
import { DepartmentPageComponent } from './department';
import { of } from 'rxjs';
import { ChangeDetectionStrategy, Component, input, signal, WritableSignal } from '@angular/core';
import { CDS } from '@interfaces/cds.interface';
import { Teaching } from '@interfaces/teaching.interface';
import { Department } from '@interfaces/department.interface';
import { ACADEMIC_YEARS } from '@values/years';

const LATEST_YEAR = ACADEMIC_YEARS[ACADEMIC_YEARS.length - 1];

@Component({
  selector: 'opis-cds-selected-section',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class MockCdsSelectedSection {}

@Component({
  selector: 'opis-disclaimers',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class MockDisclaimers {
  readonly disclaimers = input<unknown[]>([]);
}

type MockDepartmentResource = {
  value: WritableSignal<Department | null | undefined>;
  status: WritableSignal<string>;
  isLoading: WritableSignal<boolean>;
  hasValue: () => boolean;
  error: () => null;
  reload: ReturnType<typeof vi.fn>;
};

const buildDepartmentResource = (department: Department | null): MockDepartmentResource => {
  const value = signal<Department | null | undefined>(department);
  return {
    value,
    status: signal('resolved'),
    isLoading: signal(false),
    hasValue: (): boolean => value() !== undefined,
    error: (): null => null,
    reload: vi.fn(() => true),
  };
};

describe('DepartmentPageComponent', () => {
  let component: DepartmentPageComponent;
  let fixture: ComponentFixture<DepartmentPageComponent>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let mockCdsService: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let mockGraphService: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let mockDepartmentsService: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let mockTeachingService: any;
  let departmentResource: MockDepartmentResource;

  const mockDepartment = exampleDepartment;
  const mockCDS = exampleCDS;

  beforeEach(async () => {
    const mockResource = {
      isLoading: (): boolean => false,
      hasValue: (): boolean => true,
      value: (): unknown[] => [],
      error: (): null => null,
      status: (): string => 'success',
    };

    departmentResource = buildDepartmentResource(mockDepartment);
    mockDepartmentsService = {
      getCdsDepartment: vi.fn(() => mockResource),
      getDepartmentBySlug: vi.fn(() => departmentResource),
      currentDepartment: signal(null),
      selectedYear: signal('2024/2025'),
    };

    mockCdsService = {
      cdsSelected: signal(NO_CHOICE_CDS),
      getInfoCds: mockResource,
      isLoading: signal(false),
    };

    mockGraphService = {
      graphKeySelected: signal('cds_general'),
      graphBtns: signal([]),
      manageGraphSelection: vi.fn(() => mockResource),
      selectedYear: signal(null),
      selectedVIndex: signal(0),
      teachingSearch: signal(''),
    };

    const mockQuestionService = {
      loadQuestionsWeights: vi.fn(() => of(null)),
    };

    mockTeachingService = {
      selectedTeaching: signal(null),
    };

    await TestBed.configureTestingModule({
      imports: [DepartmentPageComponent],
      providers: [
        { provide: DepartmentsService, useValue: mockDepartmentsService },
        { provide: CdsService, useValue: mockCdsService },
        { provide: GraphService, useValue: mockGraphService },
        { provide: QuestionService, useValue: mockQuestionService },
        { provide: TeachingService, useValue: mockTeachingService },
        provideRouter([]),
      ],
    })
      .overrideComponent(DepartmentPageComponent, {
        remove: { imports: [CdsSelectedSection, Disclaimers] },
        add: { imports: [MockCdsSelectedSection, MockDisclaimers] },
      })
      .compileComponents();

    fixture = TestBed.createComponent(DepartmentPageComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('[DEPARTMENT]: created', () => expect(component).toBeTruthy());

  it('[DEPARTMENT]: should take the department from the slug resource, without localStorage', async () => {
    const getItem = vi.spyOn(Storage.prototype, 'getItem');
    const freshFixture = TestBed.createComponent(DepartmentPageComponent);
    await freshFixture.whenStable();

    expect(freshFixture.componentInstance['department']()).toEqual(mockDepartment);
    expect(getItem).not.toHaveBeenCalledWith('department');
  });

  it('[DEPARTMENT]: should feed the resolved department to the CDS list resource', () => {
    const departmentSignal = mockDepartmentsService.getCdsDepartment.mock.calls[0][0];
    expect(departmentSignal()).toEqual(mockDepartment);
  });

  it('[DEPARTMENT]: should publish the resolved department to currentDepartment', () => {
    expect(mockDepartmentsService.currentDepartment()).toEqual(mockDepartment);
  });

  it('[DEPARTMENT]: should show the loader while the department loads', async () => {
    departmentResource.value.set(undefined);
    departmentResource.status.set('loading');
    departmentResource.isLoading.set(true);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(component['department']()).toBeNull();
    expect(fixture.nativeElement.querySelector('opis-loader')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.department-not-found')).toBeNull();
  });

  it('[DEPARTMENT]: should show "not found" when no department matches the slug', async () => {
    departmentResource.value.set(null);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(component['departmentNotFound']()).toBe(true);
    expect(fixture.nativeElement.querySelector('.department-not-found')).not.toBeNull();
    expect(mockDepartmentsService.currentDepartment()).toBeNull();
  });

  it('[DEPARTMENT]: should show a load error with retry when the departments call fails', async () => {
    departmentResource.value.set(undefined);
    departmentResource.status.set('error');
    fixture.detectChanges();
    await fixture.whenStable();

    expect(component['departmentLoadFailed']()).toBe(true);
    expect(component['departmentNotFound']()).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('Impossibile caricare il dipartimento');

    fixture.nativeElement.querySelector('.department-not-found button').click();
    expect(departmentResource.reload).toHaveBeenCalled();
  });

  it('[DEPARTMENT]: should set isCdsSelected to true when a CDS is selected', async () => {
    component['selectCds'](mockCDS);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(component['isCdsSelected']()).toBe(true);
    expect(mockCdsService.cdsSelected()).toEqual(mockCDS);
  });

  it('[DEPARTMENT]: should set isCdsSelected to false when NO_CHOICE_VALUE is selected', async () => {
    mockCdsService.cdsSelected.set(mockCDS);
    component['selectCds'](NO_CHOICE_CDS);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(component['isCdsSelected']()).toBe(false);
  });

  it('[DEPARTMENT]: should reset graphKey to "cds_year" when deselecting a CDS', () => {
    component['selectCds'](NO_CHOICE_CDS);
    expect(mockGraphService.graphKeySelected()).toBe('cds_year');
  });

  it('[DEPARTMENT]: should update graphKeySelected on selectGraphType', () => {
    component['selectGraphType']('teaching_cds');
    expect(mockGraphService.graphKeySelected()).toBe('teaching_cds');
  });

  it('[DEPARTMENT]: should update graphKeySelected to "cds_year"', () => {
    component['selectGraphType']('cds_year');
    expect(mockGraphService.graphKeySelected()).toBe('cds_year');
  });

  it('[DEPARTMENT]: should reset graph and teaching state on ngOnDestroy', () => {
    mockGraphService.graphKeySelected.set('teaching_cds');
    mockGraphService.selectedYear.set('2023/2024');
    mockGraphService.selectedVIndex.set(2);
    mockGraphService.teachingSearch.set('algebra');
    mockTeachingService.selectedTeaching.set({ id: 1 });

    component.ngOnDestroy();

    expect(mockGraphService.graphKeySelected()).toBe('cds_year');
    expect(mockGraphService.selectedYear()).toBeNull();
    expect(mockGraphService.selectedVIndex()).toBe(0);
    expect(mockGraphService.teachingSearch()).toBe('');
    expect(mockTeachingService.selectedTeaching()).toBeNull();
    expect(mockDepartmentsService.currentDepartment()).toBeNull();
  });

  it('[DEPARTMENT]: should reset cdsSelected to NO_CHOICE_VALUE on ngOnDestroy', () => {
    mockCdsService.cdsSelected.set(mockCDS);
    component.ngOnDestroy();
    expect(mockCdsService.cdsSelected()).toEqual(NO_CHOICE_CDS);
  });

  it('[DEPARTMENT]: should reflect cdsService.isLoading', () => {
    expect(component['isLoading']()).toBe(false);
  });

  it('[DEPARTMENT]: should reflect graphService.graphBtns', () => {
    const btns = [{ value: 'cds_general', label: 'Generale', active: true, icon: 'bar_chart' }];
    mockGraphService.graphBtns.set(btns);
    fixture.detectChanges();
    expect(component['graphBtns']()).toEqual(btns);
  });

  it('[DEPARTMENT]: should NOT reset graphKey when selecting a valid CDS', () => {
    mockGraphService.graphKeySelected.set('teaching_cds');
    component['selectCds'](mockCDS);
    expect(mockGraphService.graphKeySelected()).toBe('teaching_cds');
  });

  it('[DEPARTMENT]: should return NO_CHOICE_VALUE when no CDS is selected', () => {
    expect(component['cds']()).toEqual(NO_CHOICE_CDS);
  });

  it('[DEPARTMENT]: should return false for isCdsSelected when no CDS is selected', () => {
    expect(component['isCdsSelected']()).toBe(false);
  });
});

// ─── Route restoration & sync ────────────────────────────────────────────────
describe('DepartmentPageComponent route handling', () => {
  type MockSimpleResource = {
    isLoading: () => boolean;
    hasValue: () => boolean;
    value: WritableSignal<unknown>;
    error: () => null;
    status: () => string;
  };
  type BuildSetupResult = {
    cdsListResource: {
      isLoading: () => boolean;
      hasValue: () => boolean;
      value: WritableSignal<CDS[]>;
      error: () => null;
      status: () => string;
    };
    infoCdsResource: MockSimpleResource;
    mockDepartmentsService: {
      getCdsDepartment: ReturnType<typeof vi.fn>;
      getDepartmentBySlug: ReturnType<typeof vi.fn>;
      currentDepartment: WritableSignal<Department | null>;
      selectedYear: WritableSignal<string>;
    };
    mockCdsService: {
      cdsSelected: WritableSignal<CDS>;
      getInfoCds: MockSimpleResource;
      isLoading: WritableSignal<boolean>;
    };
    mockGraphService: {
      graphKeySelected: WritableSignal<string>;
      graphBtns: WritableSignal<never[]>;
      manageGraphSelection: ReturnType<typeof vi.fn>;
      selectedYear: WritableSignal<string | null>;
      selectedVIndex: WritableSignal<number>;
      teachingSearch: WritableSignal<string>;
    };
    mockQuestionService: { loadQuestionsWeights: ReturnType<typeof vi.fn> };
    mockTeachingService: { selectedTeaching: WritableSignal<Teaching | null> };
    mockRouter: { navigate: ReturnType<typeof vi.fn> };
    mockRoute: {
      snapshot: {
        paramMap: { get: (key: string) => string | null };
        queryParamMap: { get: (key: string) => string | null };
      };
    };
  };

  const buildSetup = (
    queryParams: Record<string, string>,
    cdsListValue: CDS[] = [],
  ): BuildSetupResult => {
    const cdsListResource = {
      isLoading: (): boolean => false,
      hasValue: (): boolean => true,
      value: signal(cdsListValue),
      error: (): null => null,
      status: (): string => 'success',
    };
    const infoCdsResource = {
      isLoading: (): boolean => false,
      hasValue: (): boolean => true,
      value: signal<unknown>(null),
      error: (): null => null,
      status: (): string => 'success',
    };

    const departmentResource = buildDepartmentResource(exampleDepartment);
    const mockDepartmentsService = {
      getCdsDepartment: vi.fn(() => cdsListResource),
      getDepartmentBySlug: vi.fn(() => departmentResource),
      currentDepartment: signal<Department | null>(null),
      selectedYear: signal('2024/2025'),
    };
    const mockCdsService = {
      cdsSelected: signal<CDS>(NO_CHOICE_CDS),
      getInfoCds: infoCdsResource,
      isLoading: signal(false),
    };
    const mockGraphService = {
      graphKeySelected: signal<string>('cds_general'),
      graphBtns: signal([]),
      manageGraphSelection: vi.fn(() => infoCdsResource),
      selectedYear: signal<string | null>(null),
      selectedVIndex: signal(0),
      teachingSearch: signal(''),
    };
    const mockQuestionService = { loadQuestionsWeights: vi.fn(() => of(null)) };
    const mockTeachingService = { selectedTeaching: signal<Teaching | null>(null) };

    const mockRouter = { navigate: vi.fn(() => Promise.resolve(true)) };
    const mockRoute = {
      snapshot: {
        paramMap: {
          get: (key: string): string | null =>
            key === 'depsName' ? 'matematica_e_informatica' : null,
        },
        queryParamMap: { get: (key: string): string | null => queryParams[key] ?? null },
      },
    };

    vi.restoreAllMocks();

    return {
      cdsListResource,
      infoCdsResource,
      mockDepartmentsService,
      mockCdsService,
      mockGraphService,
      mockQuestionService,
      mockTeachingService,
      mockRouter,
      mockRoute,
    };
  };

  const createFixture = (
    deps: ReturnType<typeof buildSetup>,
  ): Promise<ComponentFixture<DepartmentPageComponent>> =>
    TestBed.configureTestingModule({
      imports: [DepartmentPageComponent],
      providers: [
        { provide: DepartmentsService, useValue: deps.mockDepartmentsService },
        { provide: CdsService, useValue: deps.mockCdsService },
        { provide: GraphService, useValue: deps.mockGraphService },
        { provide: QuestionService, useValue: deps.mockQuestionService },
        { provide: TeachingService, useValue: deps.mockTeachingService },
        { provide: Router, useValue: deps.mockRouter },
        { provide: ActivatedRoute, useValue: deps.mockRoute },
      ],
    })
      .overrideComponent(DepartmentPageComponent, {
        remove: { imports: [CdsSelectedSection, Disclaimers] },
        add: { imports: [MockCdsSelectedSection, MockDisclaimers] },
      })
      .compileComponents()
      .then(() => TestBed.createComponent(DepartmentPageComponent));

  it('[DEPARTMENT-ROUTE]: should restore view from query params', async () => {
    const deps = buildSetup({ view: 'teaching_cds' });
    await createFixture(deps);
    expect(deps.mockGraphService.graphKeySelected()).toBe('teaching_cds');
  });

  it('[DEPARTMENT-ROUTE]: should ignore invalid view query param', async () => {
    const deps = buildSetup({ view: 'invalid_view' });
    await createFixture(deps);
    expect(deps.mockGraphService.graphKeySelected()).toBe('cds_general');
  });

  it('[DEPARTMENT-ROUTE]: should restore year from query params', async () => {
    const deps = buildSetup({ year: '2023/2024' });
    await createFixture(deps);
    expect(deps.mockGraphService.selectedYear()).toBe('2023/2024');
  });

  it('[DEPARTMENT-ROUTE]: should ignore unknown year query param', async () => {
    const deps = buildSetup({ year: '1999/2000' });
    await createFixture(deps);
    expect(deps.mockGraphService.selectedYear()).toBeNull();
  });

  it('[DEPARTMENT-ROUTE]: should restore search from query params', async () => {
    const deps = buildSetup({ search: 'algebra' });
    await createFixture(deps);
    expect(deps.mockGraphService.teachingSearch()).toBe('algebra');
  });

  it('[DEPARTMENT-ROUTE]: should set pending teaching id from query params', async () => {
    const deps = buildSetup({ teaching: '42' });
    const fixture = await createFixture(deps);
    expect(fixture.componentInstance['_pendingTeachingId']()).toBe(42);
  });

  it('[DEPARTMENT-ROUTE]: should ignore non-numeric teaching query param', async () => {
    const deps = buildSetup({ teaching: 'not-a-number' });
    const fixture = await createFixture(deps);
    expect(fixture.componentInstance['_pendingTeachingId']()).toBeNull();
  });

  it('[DEPARTMENT-ROUTE]: should restore CDS from cds query param when list loads', async () => {
    const list = [exampleCDS];
    const deps = buildSetup({ cds: String(exampleCDS.id) }, list);
    const fixture = await createFixture(deps);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(deps.mockCdsService.cdsSelected().id).toBe(exampleCDS.id);
  });

  it('[DEPARTMENT-ROUTE]: should leave CDS unchanged when query param id is not in list', async () => {
    const deps = buildSetup({ cds: '999' }, [exampleCDS]);
    const fixture = await createFixture(deps);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(deps.mockCdsService.cdsSelected()).toEqual(NO_CHOICE_CDS);
  });

  it('[DEPARTMENT-ROUTE]: syncRouteWithState should call router.navigate with null params when no CDS', async () => {
    const deps = buildSetup({}, [exampleCDS]);
    const fixture = await createFixture(deps);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(deps.mockRouter.navigate).toHaveBeenCalled();
    const lastCall = deps.mockRouter.navigate.mock.calls.at(-1) as
      | [unknown, { queryParams: Record<string, unknown> }]
      | undefined;
    expect(lastCall?.[1]?.queryParams).toMatchObject({ cds: null, view: null });
  });

  it('[DEPARTMENT-ROUTE]: syncRouteWithState should include cds and view when CDS is selected', async () => {
    const deps = buildSetup({}, [exampleCDS]);
    const fixture = await createFixture(deps);
    fixture.detectChanges();
    await fixture.whenStable();

    deps.mockCdsService.cdsSelected.set(exampleCDS);
    fixture.detectChanges();
    await fixture.whenStable();

    const lastCall = deps.mockRouter.navigate.mock.calls.at(-1) as
      | [unknown, { queryParams: Record<string, unknown> }]
      | undefined;
    expect(lastCall?.[1]?.queryParams).toMatchObject({
      cds: String(exampleCDS.id),
      view: 'cds_general',
    });
  });

  it('[DEPARTMENT-ROUTE]: syncRouteWithState should include year and search for cds_year view', async () => {
    const deps = buildSetup({}, [exampleCDS]);
    const fixture = await createFixture(deps);
    fixture.detectChanges();
    await fixture.whenStable();

    deps.mockCdsService.cdsSelected.set(exampleCDS);
    deps.mockGraphService.graphKeySelected.set('cds_year');
    deps.mockGraphService.selectedYear.set('2023/2024');
    deps.mockGraphService.teachingSearch.set('algebra');
    fixture.detectChanges();
    await fixture.whenStable();

    const lastCall = deps.mockRouter.navigate.mock.calls.at(-1) as
      | [unknown, { queryParams: Record<string, unknown> }]
      | undefined;
    expect(lastCall?.[1]?.queryParams).toMatchObject({
      year: '2023/2024',
      search: 'algebra',
    });
  });

  it('[DEPARTMENT-ROUTE]: syncRouteWithState should include teaching for teaching_cds view', async () => {
    const deps = buildSetup({}, [exampleCDS]);
    const fixture = await createFixture(deps);
    fixture.detectChanges();
    await fixture.whenStable();

    deps.mockCdsService.cdsSelected.set(exampleCDS);
    deps.mockGraphService.graphKeySelected.set('teaching_cds');
    deps.mockTeachingService.selectedTeaching.set({ id: 7 } as unknown as Teaching);
    fixture.detectChanges();
    await fixture.whenStable();

    const lastCall = deps.mockRouter.navigate.mock.calls.at(-1) as
      | [unknown, { queryParams: Record<string, unknown> }]
      | undefined;
    expect(lastCall?.[1]?.queryParams).toMatchObject({ teaching: '7' });
  });

  it('[DEPARTMENT-ROUTE]: syncRouteWithState should use pendingTeaching when teaching not yet loaded', async () => {
    const deps = buildSetup({ teaching: '99' }, [exampleCDS]);
    const fixture = await createFixture(deps);
    fixture.detectChanges();
    await fixture.whenStable();

    deps.mockCdsService.cdsSelected.set(exampleCDS);
    deps.mockGraphService.graphKeySelected.set('teaching_cds');
    fixture.detectChanges();
    await fixture.whenStable();

    const lastCall = deps.mockRouter.navigate.mock.calls.at(-1) as
      | [unknown, { queryParams: Record<string, unknown> }]
      | undefined;
    expect(lastCall?.[1]?.queryParams).toMatchObject({ teaching: '99' });
  });

  it('[DEPARTMENT-ROUTE]: applyPendingTeaching should set selectedTeaching when info loads', async () => {
    const deps = buildSetup({ teaching: '5' }, [exampleCDS]);
    const fixture = await createFixture(deps);
    fixture.detectChanges();
    await fixture.whenStable();

    const teaching = { id: 5, nome: 'X' };
    deps.infoCdsResource.value.set({ teachings: [teaching], courses: {} });
    fixture.detectChanges();
    await fixture.whenStable();

    expect(deps.mockTeachingService.selectedTeaching()).toEqual(teaching);
  });

  const slugParamsOf = (
    deps: ReturnType<typeof buildSetup>,
  ): { slug: string; year: string } | undefined =>
    (
      deps.mockDepartmentsService.getDepartmentBySlug.mock.calls[0] as unknown as [
        () => { slug: string; year: string },
      ]
    )[0]();

  it('[DEPARTMENT-ROUTE]: should resolve the department from the slug and the aa param', async () => {
    const deps = buildSetup({ aa: '2023/2024' });
    await createFixture(deps);
    expect(slugParamsOf(deps)).toEqual({ slug: 'matematica_e_informatica', year: '2023/2024' });
    expect(deps.mockDepartmentsService.selectedYear()).toBe('2023/2024');
  });

  it("[DEPARTMENT-ROUTE]: should use the latest year, not the tab's last year, when aa is missing", async () => {
    const deps = buildSetup({});
    deps.mockDepartmentsService.selectedYear.set('2022/2023');
    await createFixture(deps);
    expect(slugParamsOf(deps)).toEqual({ slug: 'matematica_e_informatica', year: LATEST_YEAR });
    expect(deps.mockDepartmentsService.selectedYear()).toBe(LATEST_YEAR);
  });

  it('[DEPARTMENT-ROUTE]: should fall back to the latest year when aa is invalid', async () => {
    const deps = buildSetup({ aa: '1999/2000' });
    deps.mockDepartmentsService.selectedYear.set('2022/2023');
    await createFixture(deps);
    expect(slugParamsOf(deps)).toEqual({ slug: 'matematica_e_informatica', year: LATEST_YEAR });
    expect(deps.mockDepartmentsService.selectedYear()).toBe(LATEST_YEAR);
  });

  it('[DEPARTMENT-ROUTE]: should restore cds, view and year from a deep link', async () => {
    const deps = buildSetup({ cds: String(exampleCDS.id), view: 'cds_year', year: '2024/2025' }, [
      exampleCDS,
    ]);
    const fixture = await createFixture(deps);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(deps.mockCdsService.cdsSelected().id).toBe(exampleCDS.id);
    expect(deps.mockGraphService.graphKeySelected()).toBe('cds_year');
    expect(deps.mockGraphService.selectedYear()).toBe('2024/2025');
    const lastCall = deps.mockRouter.navigate.mock.calls.at(-1) as
      | [unknown, { queryParams: Record<string, unknown> }]
      | undefined;
    expect(lastCall?.[1]?.queryParams).toMatchObject({
      aa: LATEST_YEAR,
      cds: String(exampleCDS.id),
      view: 'cds_year',
      year: '2024/2025',
    });
  });

  it('[DEPARTMENT-ROUTE]: syncRouteWithState should write aa also when no CDS is selected', async () => {
    const deps = buildSetup({ aa: '2023/2024' }, [exampleCDS]);
    const fixture = await createFixture(deps);
    fixture.detectChanges();
    await fixture.whenStable();

    const lastCall = deps.mockRouter.navigate.mock.calls.at(-1) as
      | [unknown, { queryParams: Record<string, unknown> }]
      | undefined;
    expect(lastCall?.[1]?.queryParams).toMatchObject({ aa: '2023/2024', cds: null });
  });
});
