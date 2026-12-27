import { Component, inject } from '@angular/core';
import { AuthService } from '../../core/services/auth.service';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="page container">
      <div class="panel">
        <span class="eyebrow">Authenticated User Workspace</span>
        <h1>Welcome, {{ authService.currentUser()?.name }}</h1>
        <p class="lead">
          Your Phase 1 account session and JWT authentication guard are active.
        </p>

        <div class="meta-grid">
          <div class="meta-item">
            <span class="label">Account Email</span>
            <strong>{{ authService.currentUser()?.email }}</strong>
          </div>
          <div class="meta-item">
            <span class="label">Role</span>
            <strong>{{ authService.currentUser()?.role }}</strong>
          </div>
          <div class="meta-item">
            <span class="label">Status</span>
            <strong>{{ authService.currentUser()?.isActive ? 'Active' : 'Suspended' }}</strong>
          </div>
        </div>

        <div class="studio-callout">
          <div>
            <strong>Open Room Studio</strong>
            <p>Upload a room photo and save it privately to your account.</p>
          </div>
          <a routerLink="/studio" class="btn btn-primary">Create Project</a>
        </div>
      </div>
    </section>
  `,
  styles: [
    `
      @use 'variables' as *;
      @use 'mixins' as *;

      .page {
        padding-top: 2.5rem;
        padding-bottom: 3rem;
      }

      .panel {
        @include card-surface;
        padding: 2rem;
      }

      .eyebrow {
        font-size: 0.78rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: $color-primary;
      }

      h1 {
        margin: 0.4rem 0 0.5rem;
      }

      .lead {
        color: $color-text-muted;
        margin: 0 0 1.5rem;
      }

      .meta-grid {
        display: grid;
        gap: 1rem;
        margin-bottom: 1.5rem;

        @include tablet-up {
          grid-template-columns: repeat(3, 1fr);
        }
      }

      .meta-item {
        padding: 1rem;
        border-radius: $radius-md;
        background: $color-surface-muted;
        display: flex;
        flex-direction: column;
        gap: 0.25rem;

        .label {
          font-size: 0.8rem;
          color: $color-text-muted;
        }
      }

      .studio-callout {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        padding: 1.1rem;
        border-radius: $radius-md;
        background: $color-primary-soft;
        color: $color-primary;
        font-size: 0.92rem;

        p {
          margin: 0.15rem 0 0;
          color: $color-text-muted;
        }
      }
    `
  ]
})
export class DashboardComponent {
  readonly authService = inject(AuthService);
}
