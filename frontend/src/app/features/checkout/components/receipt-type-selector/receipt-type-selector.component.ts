import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ReceiptType } from '../../../../core/sales/cart.models';

interface ReceiptOption {
  value: ReceiptType;
  label: string;
  unavailable?: string;
}

/** Tipo de comprobante: Ticket, Factura B, Factura A (requiere CUIT) o No imprimir. */
@Component({
  selector: 'app-receipt-type-selector',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <fieldset>
      <legend class="sr-only">Comprobante</legend>
      @for (o of options; track o.value) {
        <label [class.on]="o.value === value()" [class.off]="!!o.unavailable" [title]="o.unavailable ?? ''">
          <input
            type="radio"
            name="receipt-type"
            [value]="o.value"
            [checked]="o.value === value()"
            [disabled]="!!o.unavailable"
            (change)="valueChange.emit(o.value)"
          />
          {{ o.label }}
        </label>
      }
    </fieldset>
  `,
  styles: `
    fieldset {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin: 0;
      padding: 6px;
      border: 0;
      border-radius: 12px;
      background: var(--light-gray-dark);
    }
    label {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 10px 12px;
      border-radius: 8px;
      font-size: 14px;
      white-space: nowrap;
      font-weight: 600;
      color: var(--dark-gray-dark);
      cursor: pointer;
    }
    label.on {
      background: #fff;
      color: var(--text);
      font-weight: 700;
      box-shadow: 0 1px 2px rgb(67 74 84 / 15%);
    }
    label.off {
      opacity: 0.5;
      cursor: not-allowed;
    }
    label:focus-within {
      outline: 3px solid var(--blue-jeans-dark);
      outline-offset: 1px;
    }
    input {
      accent-color: var(--text-blue);
    }
    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip: rect(0 0 0 0);
      white-space: nowrap;
    }
  `,
})
export class ReceiptTypeSelectorComponent {
  readonly value = input.required<ReceiptType>();
  readonly valueChange = output<ReceiptType>();

  protected readonly options: ReceiptOption[] = [
    { value: 'ticket', label: 'Ticket' },
    { value: 'invoice-b', label: 'Factura B' },
    { value: 'invoice-a', label: 'Factura A', unavailable: 'Requiere un cliente con CUIT (próximamente).' },
    { value: 'none', label: 'No imprimir' },
  ];
}
