import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, catchError, map, of, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiSuccessResponse, AuthPayload, User } from '../models/user.model';

const TOKEN_STORAGE_KEY = 'swpv_access_token';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly userSignal = signal<User | null>(null);
  private readonly initializedSignal = signal<boolean>(false);

  readonly currentUser = this.userSignal.asReadonly();
  readonly isInitialized = this.initializedSignal.asReadonly();
  readonly isAuthenticated = computed(() => this.userSignal() !== null);
  readonly isAdmin = computed(() => this.userSignal()?.role === 'admin');

  getAccessToken(): string | null {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  }

  initializeSession(): Observable<void> {
    const token = this.getAccessToken();
    if (!token) {
      this.initializedSignal.set(true);
      return of(void 0);
    }

    return this.http.get<ApiSuccessResponse<{ user: User }>>(`${environment.apiUrl}/auth/me`).pipe(
      tap((res) => {
        this.userSignal.set(res.data.user);
        this.initializedSignal.set(true);
      }),
      map(() => void 0),
      catchError(() => {
        this.clearSessionState();
        this.initializedSignal.set(true);
        return of(void 0);
      })
    );
  }

  register(payload: { name: string; email: string; password: string }): Observable<User> {
    return this.http
      .post<ApiSuccessResponse<AuthPayload>>(`${environment.apiUrl}/auth/register`, payload)
      .pipe(
        tap((res) => this.persistSession(res.data)),
        map((res) => res.data.user)
      );
  }

  login(payload: { email: string; password: string }): Observable<User> {
    return this.http
      .post<ApiSuccessResponse<AuthPayload>>(`${environment.apiUrl}/auth/login`, payload)
      .pipe(
        tap((res) => this.persistSession(res.data)),
        map((res) => res.data.user)
      );
  }

  logout(redirectToLogin = true): void {
    this.clearSessionState();
    if (redirectToLogin) {
      this.router.navigate(['/login']);
    }
  }

  private persistSession(payload: AuthPayload): void {
    localStorage.setItem(TOKEN_STORAGE_KEY, payload.accessToken);
    this.userSignal.set(payload.user);
  }

  private clearSessionState(): void {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    this.userSignal.set(null);
  }
}
