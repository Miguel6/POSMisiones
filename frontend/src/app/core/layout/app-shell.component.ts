import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ConnectionStatusComponent } from '../../shared/components/connection-status/connection-status.component';
import { AuthService } from '../auth/auth.service';
import { StoreService } from '../config/store.service';

interface NavItem {
  path: string;
  label: string;
}

/** Barra superior con navegación entre secciones. Envuelve todas las pantallas menos el login. */
@Component({
  selector: 'app-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, ConnectionStatusComponent],
  template: `
    <header class="bar">
      <div class="store">
        <div class="logo" aria-hidden="true">{{ store().logoLetter }}</div>
        <div class="store-name">{{ store().name }}</div>
      </div>
      <nav aria-label="Secciones">
        @for (item of nav; track item.path) {
          <a
            [routerLink]="item.path"
            routerLinkActive="active"
            ariaCurrentWhenActive="page"
          >
            {{ item.label }}
          </a>
        }
      </nav>
      <div class="spacer"></div>
      <app-connection-status />
      <span class="user">{{ auth.session()?.user?.name }}</span>
      <button type="button" class="logout" (click)="logout()">Salir</button>
    </header>
    <router-outlet />
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      min-height: 100vh;
    }
    .bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 16px;
      padding: 10px 24px;
      background: var(--dark-gray-dark);
      color: #fff;
    }
    .store {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .logo {
      width: 36px;
      height: 36px;
      border-radius: 10px;
      background: var(--sunflower-dark);
      color: var(--text);
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 800;
      font-size: 18px;
    }
    .store-name {
      font-weight: 700;
      font-size: 15px;
    }
    nav {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
    }
    nav a {
      padding: 8px 14px;
      border-radius: 8px;
      color: var(--light-gray-dark);
      font-weight: 500;
      font-size: 14px;
      text-decoration: none;
    }
    nav a:hover {
      background: rgb(255 255 255 / 10%);
    }
    nav a.active {
      background: var(--blue-jeans);
      color: #1f2329;
      font-weight: 700;
    }
    nav a:focus-visible,
    .logout:focus-visible {
      outline: 3px solid var(--blue-jeans);
      outline-offset: 2px;
    }
    .spacer {
      flex: 1;
    }
    .user {
      font-size: 13px;
      font-weight: 600;
    }
    .logout {
      height: 32px;
      padding: 0 12px;
      border: 0;
      border-radius: 8px;
      background: rgb(255 255 255 / 12%);
      color: #fff;
      font: inherit;
      font-size: 13px;
      cursor: pointer;
    }
    @media (max-width: 600px) {
      .bar {
        padding: 10px 16px;
      }
    }
  `,
})
export class AppShellComponent {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly store = inject(StoreService).info;

  protected readonly nav: NavItem[] = [
    { path: '/register', label: 'Caja' },
    { path: '/products', label: 'Productos' },
    { path: '/pricing', label: 'Precios' },
    { path: '/inventory', label: 'Stock' },
    { path: '/customers', label: 'Clientes' },
    { path: '/cash-closing', label: 'Cierre de caja' },
  ];

  protected logout(): void {
    this.auth.logout();
    this.router.navigateByUrl('/login');
  }
}
