import { Routes } from '@angular/router';

export const SCHOOL_LISTS_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./school-lists.page').then((m) => m.SchoolListsPage) },
];
