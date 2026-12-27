import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiSuccessResponse, HealthStatus } from '../models/user.model';

@Injectable({
  providedIn: 'root'
})
export class HealthService {
  private readonly http = inject(HttpClient);

  checkHealth(): Observable<HealthStatus> {
    return this.http
      .get<ApiSuccessResponse<HealthStatus>>(`${environment.apiUrl}/health`)
      .pipe(map((res) => res.data));
  }
}
