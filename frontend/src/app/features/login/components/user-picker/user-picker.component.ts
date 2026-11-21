import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import { StaffUser } from '../../../../core/auth/auth.models';

const TINTS = ['#F8E1EE', '#DDF1FA', '#FFF1CC', '#E9E3FA', '#E3F2D3', '#FDE3DC'];

@Component({
  selector: 'app-user-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="grid" role="radiogroup" aria-label="Usuario">
      @for (user of users(); track user.id; let i = $index) {
        <button
          type="button"
          role="radio"
          class="user"
          [class.selected]="user.id === selectedId()"
          [attr.aria-checked]="user.id === selectedId()"
          (click)="selectedId.set(user.id)"
        >
          <span class="avatar" aria-hidden="true" [style.background]="tint(i)">
            {{ initials(user.name) }}
          </span>
          <span>
            <span class="name">{{ user.name }}</span>
            <span class="role">{{ user.role === 'Dueño' ? 'Administrador' : 'Caja' }}</span>
          </span>
        </button>
      }
    </div>
  `,
  styles: `
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
      gap: 10px;
    }
    .user {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 14px;
      border: 0;
      border-radius: 14px;
      background: #fff;
      box-shadow: 0 0 0 1px var(--light-gray-dark);
      font: inherit;
      color: var(--text);
      text-align: left;
      cursor: pointer;
    }
    .user.selected {
      box-shadow: 0 0 0 3px var(--blue-jeans-dark);
    }
    .user:focus-visible {
      outline: 3px solid var(--blue-jeans-dark);
      outline-offset: 3px;
    }
    .avatar {
      flex: none;
      width: 44px;
      height: 44px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 800;
    }
    .name {
      display: block;
      font-size: 16px;
      font-weight: 700;
    }
    .role {
      display: block;
      font-size: 12px;
      color: var(--dark-gray);
    }
  `,
})
export class UserPickerComponent {
  readonly users = input.required<StaffUser[]>();
  readonly selectedId = model<string | null>(null);

  protected tint(i: number): string {
    return TINTS[i % TINTS.length];
  }

  protected initials(name: string): string {
    return name.slice(0, 2).toUpperCase();
  }
}
