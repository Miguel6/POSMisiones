import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-school-lists-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<h1>School lists</h1>`,
})
export class SchoolListsPage {}
