import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-cash-closing-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<h1>Cash closing</h1>`,
})
export class CashClosingPage {}
