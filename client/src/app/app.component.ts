import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NavbarComponent } from './shared/components/navbar/navbar.component';
import { ToastNotificationComponent } from './shared/components/toast-notification/toast-notification.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, NavbarComponent, ToastNotificationComponent],
  template: `
    <app-navbar />
    <app-toast-notification />
    <main class="app-main">
      <router-outlet />
    </main>
  `,
  styles: [
    `
      .app-main {
        min-height: calc(100vh - 64px);
      }
    `
  ]
})
export class AppComponent {}
