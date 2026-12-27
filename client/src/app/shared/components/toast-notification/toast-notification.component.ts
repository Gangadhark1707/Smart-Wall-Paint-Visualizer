import { Component, inject } from '@angular/core';
import { ToastService } from '../../../core/services/toast.service';

@Component({
  selector: 'app-toast-notification',
  standalone: true,
  template: `
    <div class="toast-stack" aria-live="polite">
      @for (toast of toastService.toasts(); track toast.id) {
        <div class="toast-item" [class]="'toast-item toast-' + toast.type">
          <span class="toast-text">{{ toast.message }}</span>
          <button
            type="button"
            class="toast-close"
            (click)="toastService.dismiss(toast.id)"
            aria-label="Dismiss notification"
          >
            &times;
          </button>
        </div>
      }
    </div>
  `,
  styles: [
    `
      @use 'variables' as *;

      .toast-stack {
        position: fixed;
        top: 4.5rem;
        right: 1.25rem;
        z-index: 1000;
        display: flex;
        flex-direction: column;
        gap: 0.6rem;
        max-width: 360px;
      }

      .toast-item {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        padding: 0.8rem 1rem;
        border-radius: $radius-md;
        box-shadow: $shadow-md;
        font-size: 0.9rem;
        font-weight: 500;
        border: 1px solid $color-border;
        background: $color-surface;
      }

      .toast-success {
        background: $color-success-soft;
        border-color: rgba($color-success, 0.35);
        color: $color-success;
      }

      .toast-error {
        background: $color-danger-soft;
        border-color: rgba($color-danger, 0.35);
        color: $color-danger;
      }

      .toast-info {
        background: $color-primary-soft;
        border-color: rgba($color-primary, 0.35);
        color: $color-primary;
      }

      .toast-close {
        background: transparent;
        border: none;
        font-size: 1.2rem;
        line-height: 1;
        cursor: pointer;
        color: inherit;
      }
    `
  ]
})
export class ToastNotificationComponent {
  readonly toastService = inject(ToastService);
}
