import { Pipe, PipeTransform } from '@angular/core';

const withDecimals = new Intl.NumberFormat('es-AR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const noDecimals = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 });

/**
 * Formatea centavos (enteros) como `$ 1.234,50`.
 * Con `compact` (`{{ x | money: true }}`) omite ",00" si el monto es entero: `$ 1.234`.
 */
@Pipe({ name: 'money' })
export class MoneyPipe implements PipeTransform {
  transform(centavos: number | null | undefined, compact = false): string {
    if (centavos == null) return '';
    const fmt = compact && centavos % 100 === 0 ? noDecimals : withDecimals;
    return `$ ${fmt.format(centavos / 100)}`;
  }
}
