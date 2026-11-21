import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-customers-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<h1>Customers</h1>`,
})
export class CustomersPage {}
