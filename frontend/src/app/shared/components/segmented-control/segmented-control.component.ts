import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';

export interface SegmentOption<T> {
  value: T;
  label: string;
}

/** Selector de opciones excluyentes con aspecto de pestañas (radiogroup accesible). */
@Component({
  selector: 'app-segmented-control',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="label" [id]="labelId()">{{ label() }}</span>
    <div class="track" role="radiogroup" [attr.aria-labelledby]="labelId()">
      @for (opt of options(); track opt.value) {
        <button
          type="button"
          role="radio"
          class="segment"
          [class.selected]="opt.value === value()"
          [attr.aria-checked]="opt.value === value()"
          (click)="value.set(opt.value)"
        >
          {{ opt.label }}
        </button>
      }
    </div>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .label {
      font-size: 13px;
      font-weight: 700;
      color: var(--dark-gray);
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }
    .track {
      display: grid;
      grid-auto-columns: minmax(0, 1fr);
      grid-auto-flow: column;
      gap: 6px;
      padding: 5px;
      border-radius: 10px;
      background: var(--light-gray-dark);
    }
    .segment {
      height: 42px;
      border: 0;
      border-radius: 7px;
      background: transparent;
      font: inherit;
      font-size: 14px;
      font-weight: 600;
      color: var(--dark-gray-dark);
      cursor: pointer;
    }
    .segment.selected {
      background: #fff;
      font-weight: 700;
      color: var(--text);
      box-shadow: 0 1px 2px rgb(67 74 84 / 15%);
    }
    .segment:focus-visible {
      outline: 3px solid var(--blue-jeans-dark);
      outline-offset: 1px;
    }
  `,
})
export class SegmentedControlComponent<T> {
  readonly label = input.required<string>();
  readonly options = input.required<SegmentOption<T>[]>();
  readonly value = model.required<T>();

  private static nextId = 0;
  protected readonly labelId = () => this.id;
  private readonly id = `segmented-${SegmentedControlComponent.nextId++}`;
}
