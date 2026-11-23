import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { AppShellComponent } from './core/layout/app-shell.component';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  { path: 'login', loadChildren: () => import('./features/login/login.routes').then((m) => m.LOGIN_ROUTES) },
  {
    // Pantallas con la barra superior: requieren sesión.
    path: '',
    component: AppShellComponent,
    canActivate: [authGuard],
    children: [
      { path: 'register', loadChildren: () => import('./features/register/register.routes').then((m) => m.REGISTER_ROUTES) },
      { path: 'checkout', loadChildren: () => import('./features/checkout/checkout.routes').then((m) => m.CHECKOUT_ROUTES) },
      { path: 'products', loadChildren: () => import('./features/products/products.routes').then((m) => m.PRODUCTS_ROUTES) },
      { path: 'pricing', loadChildren: () => import('./features/pricing/pricing.routes').then((m) => m.PRICING_ROUTES) },
      { path: 'inventory', loadChildren: () => import('./features/inventory/inventory.routes').then((m) => m.INVENTORY_ROUTES) },
      { path: 'cash-closing', loadChildren: () => import('./features/cash-closing/cash-closing.routes').then((m) => m.CASH_CLOSING_ROUTES) },
      { path: 'customers', loadChildren: () => import('./features/customers/customers.routes').then((m) => m.CUSTOMERS_ROUTES) },
      { path: 'school-lists', loadChildren: () => import('./features/school-lists/school-lists.routes').then((m) => m.SCHOOL_LISTS_ROUTES) },
      { path: 'dashboard', loadChildren: () => import('./features/dashboard/dashboard.routes').then((m) => m.DASHBOARD_ROUTES) },
    ],
  },
  { path: '**', redirectTo: 'register' },
];
