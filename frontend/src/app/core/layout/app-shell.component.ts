import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ConnectionStatusComponent } from '../../shared/components/connection-status/connection-status.component';
import { SyncService } from '../services/sync.service';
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
      <div class="who">
        <span class="who-main">{{ who() }}</span>
        <span class="who-sub">{{ shiftLine() }}</span>
      </div>
      <button type="button" class="logout" (click)="logout()">Salir</button>
    </header>
    @if (!sync.online()) {
      <div class="offline" role="status">
        <i class="pi pi-wifi" aria-hidden="true"></i>
        <span>
          Estás trabajando <strong>sin internet</strong>. Podés seguir armando ventas; lo que necesite
          el servidor (guardar productos, cobrar) va a funcionar cuando vuelva la conexión.
        </span>
      </div>
    }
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
    .who {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      font-size: 13px;
      line-height: 1.3;
    }
    .who-main {
      font-weight: 600;
    }
    .who-sub {
      color: var(--medium-gray);
      font-variant-numeric: tabular-nums;
    }
    .offline {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 24px;
      background: #fff4d6;
      border-bottom: 1px solid #f3dc9a;
      color: var(--text-amber);
      font-size: 14px;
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
  private readonly storeService = inject(StoreService);
  protected readonly store = this.storeService.info;
  protected readonly sync = inject(SyncService);
  private readonly now = signal(new Date());

  /** "Caja 1 · Lucía" */
  protected readonly who = computed(() => {
    const s = this.auth.session();
    return s ? `Caja ${s.register} · ${s.user.name}` : '';
  });

  /** "Turno mañana · 12:24" */
  protected readonly shiftLine = computed(() => {
    const s = this.auth.session();
    const { shifts, timeZone } = this.store();
    const label = shifts.find((x) => x.value === s?.shift)?.label.toLowerCase() ?? '';
    const time = this.now().toLocaleTimeString('es-AR', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone,
    });
    return label ? `Turno ${label} · ${time}` : time;
  });

  constructor() {
    const clock = setInterval(() => this.now.set(new Date()), 15_000);
    inject(DestroyRef).onDestroy(() => clearInterval(clock));
  }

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
