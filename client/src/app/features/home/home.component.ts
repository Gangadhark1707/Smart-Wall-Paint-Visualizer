import { Component, OnInit, inject, signal } from '@angular/core';
import { TitleCasePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { HealthService } from '../../core/services/health.service';
import { HealthStatus } from '../../core/models/user.model';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink, TitleCasePipe],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss'
})
export class HomeComponent implements OnInit {
  readonly authService = inject(AuthService);
  private readonly healthService = inject(HealthService);

  readonly health = signal<HealthStatus | null>(null);
  readonly healthError = signal<string | null>(null);

  ngOnInit(): void {
    this.healthService.checkHealth().subscribe({
      next: (status) => {
        this.health.set(status);
        this.healthError.set(null);
      },
      error: (err) => {
        this.healthError.set(err?.message || 'Backend health check unavailable');
      }
    });
  }
}
