import { Pipe, PipeTransform } from '@angular/core';

const formatter = new Intl.NumberFormat('es-AR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Formatea centavos (enteros) como `$ 1.234,50`. */
@Pipe({ name: 'money' })
export class MoneyPipe implements PipeTransform {
  transform(centavos: number | null | undefined): string {
    if (centavos == null) return '';
    return `$ ${formatter.format(centavos / 100)}`;
  }
}
