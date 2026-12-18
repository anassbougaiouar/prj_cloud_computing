import { Component, input } from '@angular/core';

@Component({
  selector: 'app-icon',
  template: `
    <svg
      xmlns="http://www.w3.org/2000/svg"
      [attr.width]="size()"
      [attr.height]="size()"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      [attr.stroke-width]="strokeWidth()"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      @switch (name()) {
        @case ('dashboard') {
          <rect x="3" y="3" width="7" height="7" rx="1.5"></rect>
          <rect x="14" y="3" width="7" height="7" rx="1.5"></rect>
          <rect x="3" y="14" width="7" height="7" rx="1.5"></rect>
          <rect x="14" y="14" width="7" height="7" rx="1.5"></rect>
        }
        @case ('box') {
          <path d="M21 8.2 12 3 3 8.2v7.6L12 21l9-5.2V8.2Z"></path>
          <path d="m3.3 8.3 8.7 5 8.7-5"></path>
          <path d="M12 21v-7.7"></path>
        }
        @case ('layers') {
          <path d="m12 2 9 5-9 5-9-5 9-5Z"></path>
          <path d="m3 12 9 5 9-5"></path>
          <path d="m3 17 9 5 9-5"></path>
        }
        @case ('cart') {
          <circle cx="9" cy="20" r="1.4"></circle>
          <circle cx="19" cy="20" r="1.4"></circle>
          <path d="M3 4h2l2.3 11.2a2 2 0 0 0 2 1.6h7.9a2 2 0 0 0 2-1.6L21 8H6"></path>
        }
        @case ('shield') {
          <path d="M12 22s8-3.6 8-10V5l-8-3-8 3v7c0 6.4 8 10 8 10Z"></path>
          <path d="m9 12 2 2 4-4"></path>
        }
        @case ('logout') {
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
          <path d="m16 17 5-5-5-5"></path>
          <path d="M21 12H9"></path>
        }
        @case ('menu') {
          <path d="M4 6h16"></path>
          <path d="M4 12h16"></path>
          <path d="M4 18h16"></path>
        }
        @case ('close') {
          <path d="M6 6l12 12"></path>
          <path d="M18 6 6 18"></path>
        }
        @case ('plus') {
          <path d="M12 5v14"></path>
          <path d="M5 12h14"></path>
        }
        @case ('search') {
          <circle cx="11" cy="11" r="7"></circle>
          <path d="m20 20-3.5-3.5"></path>
        }
        @case ('refresh') {
          <path d="M21 12a9 9 0 1 1-2.6-6.4"></path>
          <path d="M21 3v6h-6"></path>
        }
        @case ('arrow-right') {
          <path d="M5 12h14"></path>
          <path d="m13 6 6 6-6 6"></path>
        }
        @case ('alert') {
          <path d="M10.3 3.6 2.6 17a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 3.6a2 2 0 0 0-3.4 0Z"></path>
          <path d="M12 9v4"></path>
          <path d="M12 17h.01"></path>
        }
        @case ('check') {
          <path d="m20 6-11 11-5-5"></path>
        }
        @case ('user') {
          <circle cx="12" cy="8" r="4"></circle>
          <path d="M4 21a8 8 0 0 1 16 0"></path>
        }
        @case ('lock') {
          <rect x="4" y="10" width="16" height="11" rx="2"></rect>
          <path d="M8 10V7a4 4 0 0 1 8 0v3"></path>
        }
        @case ('eye') {
          <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"></path>
          <circle cx="12" cy="12" r="2.5"></circle>
        }
        @case ('eye-off') {
          <path d="m3 3 18 18"></path>
          <path d="M10.6 6.2A10.9 10.9 0 0 1 12 6c6.5 0 10 6 10 6a18.4 18.4 0 0 1-3 3.6"></path>
          <path d="M6.6 6.6C3.6 8.4 2 12 2 12s3.5 6 10 6a10.7 10.7 0 0 0 4.4-.9"></path>
          <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"></path>
        }
        @case ('calendar') {
          <rect x="3" y="5" width="18" height="16" rx="2"></rect>
          <path d="M16 3v4"></path>
          <path d="M8 3v4"></path>
          <path d="M3 10h18"></path>
        }
        @case ('euro') {
          <path d="M18 7.5a6.5 6.5 0 1 0 0 9"></path>
          <path d="M4 10.5h9"></path>
          <path d="M4 13.5h8"></path>
        }
        @case ('clock') {
          <circle cx="12" cy="12" r="9"></circle>
          <path d="M12 7v5l3 2"></path>
        }
        @default {
          <circle cx="12" cy="12" r="9"></circle>
        }
      }
    </svg>
  `,
})
export class IconComponent {
  readonly name = input.required<string>();
  readonly size = input(20);
  readonly strokeWidth = input(1.8);
}
