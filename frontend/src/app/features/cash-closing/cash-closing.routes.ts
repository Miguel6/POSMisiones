import { Routes } from '@angular/router';

export const CASH_CLOSING_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./cash-closing.page').then((m) => m.CashClosingPage) },
];
