import { Routes } from '@angular/router';
import { DepartmentPageComponent } from './pages/department/department';
import { InfoPageComponent } from './pages/info/info';
import { HomePageComponent } from './pages/home/home';
import { FormulaComponent } from './pages/formula/formula';
import { Login } from './pages/login/login';
import { DocentiPageComponent } from './pages/docenti/docenti';
import { DocentePageComponent } from './pages/docente/docente';
import { RECREATE_ON_URL_EDIT } from './url-driven-reuse.strategy';

export const routes: Routes = [
  { path: '', component: HomePageComponent },
  { path: 'formula', component: FormulaComponent },
  { path: 'info', component: InfoPageComponent },
  { path: 'login', component: Login },
  {
    path: 'department/:depsName',
    component: DepartmentPageComponent,
    data: { [RECREATE_ON_URL_EDIT]: true },
  },
  { path: 'docenti', component: DocentiPageComponent },
  { path: 'docenti/:id', component: DocentePageComponent },
  { path: '**', redirectTo: '', pathMatch: 'full' },
];
