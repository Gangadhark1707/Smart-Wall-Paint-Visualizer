import { Component, input } from '@angular/core';

@Component({
  selector: 'app-loading-spinner',
  standalone: true,
  template: `
    <div class="spinner-wrap" role="status" aria-live="polite">
      <span class="spinner" [style.width.px]="size()" [style.height.px]="size()"></span>
      @if (label()) {
        <span class="spinner-label">{{ label() }}</span>
      }
    </div>
  `,
  styles: [
    `
      @use 'variables' as *;

      .spinner-wrap {
        display: inline-flex;
        align-items: center;
        gap: 0.6rem;
      }

      .spinner {
        display: inline-block;
        border: 3px solid $color-primary-soft;
        border-top-color: $color-primary;
        border-radius: 50%;
        animation: spin 0.75s linear infinite;
      }

      .spinner-label {
        font-size: 0.9rem;
        color: $color-text-muted;
      }

      @keyframes spin {
        to {
          transform: rotate(360deg);
        }
      }
    `
  ]
})
export class LoadingSpinnerComponent {
  readonly size = input<number>(20);
  readonly label = input<string>('');
}
