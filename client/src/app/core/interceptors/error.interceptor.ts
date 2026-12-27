import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { ToastService } from '../services/toast.service';
import { ApiErrorResponse } from '../models/user.model';

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const toastService = inject(ToastService);

  return next(req).pipe(
    catchError((err: HttpErrorResponse) => {
      const isAuthEndpoint =
        req.url.includes('/auth/login') ||
        req.url.includes('/auth/register') ||
        req.url.includes('/auth/me');

      if (err.status === 401 && !isAuthEndpoint && authService.isAuthenticated()) {
        toastService.error('Your session expired. Please sign in again.');
        authService.logout(true);
      }

      const body = err.error as ApiErrorResponse | undefined;
      const message =
        body?.error?.message ||
        (err.status === 0
          ? 'Unable to reach API server. Verify the backend is running.'
          : 'An unexpected request error occurred.');

      return throwError(() => ({
        status: err.status,
        code: body?.error?.code || 'HTTP_ERROR',
        message,
        details: body?.error?.details
      }));
    })
  );
};
