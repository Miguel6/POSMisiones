import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';

import { Shift } from '../../core/auth/auth.models';
import { AuthService } from '../../core/auth/auth.service';
import { StoreService } from '../../core/config/store.service';
import { HotkeyService } from '../../core/services/hotkey.service';
import { SyncService } from '../../core/services/sync.service';
import {
  SegmentOption,
  SegmentedControlComponent,
} from '../../shared/components/segmented-control/segmented-control.component';
import { PinPadComponent } from './components/pin-pad/pin-pad.component';
import { UserPickerComponent } from './components/user-picker/user-picker.component';

const PIN_LENGTH = 4;

@Component({
  selector: 'app-login-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UserPickerComponent, PinPadComponent, SegmentedControlComponent],
  templateUrl: './login.page.html',
  styleUrl: './login.page.scss',
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly hotkeys = inject(HotkeyService);
  protected readonly sync = inject(SyncService);

  private readonly storeService = inject(StoreService);

  protected readonly store = this.storeService.info;
  protected readonly pinLength = PIN_LENGTH;
  protected readonly users = this.auth.users;
  protected readonly usersError = this.auth.usersError;

  protected readonly registerOptions = computed<SegmentOption<number>[]>(() =>
    this.store().registers.map((n) => ({ value: n, label: `Caja ${n}` })),
  );
  protected readonly shiftOptions = computed<SegmentOption<Shift>[]>(() =>
    this.store().shifts.map(({ value, label }) => ({ value, label })),
  );

  protected readonly userId = signal<string | null>(null);
  protected readonly pin = signal('');
  protected readonly register = signal(this.store().registers[0] ?? 1);
  protected readonly shift = signal<Shift>(this.storeService.currentShift());
  protected readonly error = signal<string | null>(null);
  protected readonly submitting = signal(false);
  protected readonly now = signal(new Date());

  protected readonly canSubmit = computed(
    () => !!this.userId() && this.pin().length === PIN_LENGTH && !this.submitting(),
  );

  protected readonly dateLine = computed(() => {
    const d = this.now();
    const { timeZone: tz, location } = this.store();
    const weekday = d.toLocaleDateString('es-AR', { weekday: 'long', timeZone: tz });
    const date = d.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', timeZone: tz });
    const time = d.toLocaleTimeString('es-AR', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: tz,
    });
    return [location, `${weekday} ${date}`, time].filter(Boolean).join(' · ');
  });

  private readonly pinPad = viewChild.required(PinPadComponent);

  constructor() {
    const destroyRef = inject(DestroyRef);

    const clock = setInterval(() => this.now.set(new Date()), 15_000);
    destroyRef.onDestroy(() => clearInterval(clock));

    for (const d of '0123456789') {
      this.hotkeys.register(d, () => this.typeDigit(d), destroyRef);
    }
    this.hotkeys.register('Backspace', () => this.pinPad().backspace(), destroyRef);
    this.hotkeys.register('Enter', () => this.submit(), destroyRef);

    this.loadUsers();
  }

  protected async loadUsers(): Promise<void> {
    await this.auth.loadUsers();
    if (!this.userId()) this.userId.set(this.users()[0]?.id ?? null);
  }

  protected selectUser(id: string | null): void {
    this.userId.set(id);
    this.clearPin();
  }

  protected onPinChange(pin: string): void {
    this.pin.set(pin);
    if (pin.length > 0) this.error.set(null);
  }

  protected async submit(): Promise<void> {
    if (!this.canSubmit()) return;
    this.submitting.set(true);
    try {
      const result = await this.auth.login({
        userId: this.userId()!,
        pin: this.pin(),
        register: this.register(),
        shift: this.shift(),
      });
      if (result === 'ok') {
        // TODO: ir a apertura de caja cuando exista la pantalla.
        await this.router.navigateByUrl('/register');
        return;
      }
      this.error.set(
        result === 'invalid-pin'
          ? 'PIN incorrecto. Probá de nuevo.'
          : 'No se pudo conectar con el servidor. Probá de nuevo.',
      );
      this.pin.set('');
    } finally {
      this.submitting.set(false);
    }
  }

  private typeDigit(d: string): void {
    this.error.set(null);
    this.pinPad().press(d);
  }

  private clearPin(): void {
    this.pin.set('');
    this.error.set(null);
  }
}
