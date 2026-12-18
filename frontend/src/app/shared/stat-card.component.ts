import { Component, input } from '@angular/core';

import { IconComponent } from './icon.component';

@Component({
  selector: 'app-stat-card',
  imports: [IconComponent],
  template: `
    <article [class]="'stat-card stat-' + tone()">
      <span class="stat-icon">
        <app-icon [name]="icon()" [size]="22"></app-icon>
      </span>
      <div class="stat-copy">
        <p class="stat-label">{{ label() }}</p>
        <p class="stat-value">{{ value() }}</p>
        @if (hint()) {
          <p class="stat-hint">{{ hint() }}</p>
        }
      </div>
    </article>
  `,
})
export class StatCardComponent {
  readonly label = input.required<string>();
  readonly value = input.required<string | number>();
  readonly hint = input('');
  readonly icon = input('box');
  readonly tone = input('blue');
}
