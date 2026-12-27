import { Component, inject } from '@angular/core';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-admin-shell',
  standalone: true,
  template: `
    <section class="page container">
      <div class="panel">
        <span class="eyebrow">Role-Protected Admin Console</span>
        <h1>Administrator Workspace</h1>
        <p class="lead">
          Signed in as <strong>{{ authService.currentUser()?.email }}</strong>.
          Admin route guard and JWT role enforcement are active.
        </p>

        <div class="phase-note">
          <strong>Phase 1 Verified Boundary:</strong>
          Users management, Colours &amp; Patterns CRUD, Audit Log viewer, and KPI Analytics
          will be connected here in Phases 2 and 6.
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
        color: $color-accent;
      }

      h1 {
        margin: 0.4rem 0 0.5rem;
      }

      .lead {
        color: $color-text-muted;
        margin: 0 0 1.5rem;
      }

      .phase-note {
        padding: 1rem;
        border-radius: $radius-md;
        background: rgba($color-accent, 0.12);
        color: $color-text;
        font-size: 0.92rem;
      }
    `
  ]
})
export class AdminShellComponent {
  readonly authService = inject(AuthService);
}
