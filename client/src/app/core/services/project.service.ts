import { HttpClient, HttpEvent, HttpEventType, HttpRequest } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, filter, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiSuccessResponse } from '../models/user.model';
import { RoomProject } from '../models/project.model';

export interface ProjectUploadResult {
  project: RoomProject;
  progress: number;
}

@Injectable({
  providedIn: 'root'
})
export class ProjectService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/projects`;

  createRoomProject(title: string, roomType: string, file: File): Observable<ProjectUploadResult> {
    const formData = new FormData();
    formData.append('title', title);
    formData.append('roomType', roomType);
    formData.append('roomImage', file);

    const request = new HttpRequest('POST', this.baseUrl, formData, {
      reportProgress: true
    });

    return this.http.request<ApiSuccessResponse<{ project: RoomProject }>>(request).pipe(
      filter((event): event is HttpEvent<ApiSuccessResponse<{ project: RoomProject }>> =>
        event.type === HttpEventType.UploadProgress || event.type === HttpEventType.Response
      ),
      map((event) => {
        if (event.type === HttpEventType.UploadProgress) {
          const progress = event.total
            ? Math.round((event.loaded / event.total) * 100)
            : 0;
          return { project: null as unknown as RoomProject, progress };
        }

        if (event.type === HttpEventType.Response) {
          return { project: event.body!.data.project, progress: 100 };
        }

        return { project: null as unknown as RoomProject, progress: 0 };
      })
    );
  }

  listProjects(): Observable<RoomProject[]> {
    return this.http
      .get<ApiSuccessResponse<{ projects: RoomProject[] }>>(this.baseUrl)
      .pipe(map((response) => response.data.projects));
  }

  getProject(projectId: string): Observable<RoomProject> {
    return this.http
      .get<ApiSuccessResponse<{ project: RoomProject }>>(`${this.baseUrl}/${projectId}`)
      .pipe(map((response) => response.data.project));
  }

  updateProject(projectId: string, updates: {
    title?: string;
    roomType?: string;
    wallLayers?: unknown[];
  }): Observable<RoomProject> {
    return this.http
      .patch<ApiSuccessResponse<{ project: RoomProject }>>(
        `${this.baseUrl}/${projectId}`,
        updates
      )
      .pipe(map((response) => response.data.project));
  }

  getRoomImage(projectId: string): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/${projectId}/image`, {
      responseType: 'blob'
    });
  }

  deleteProject(projectId: string): Observable<void> {
    return this.http
      .delete<ApiSuccessResponse<{ deleted: boolean }>>(`${this.baseUrl}/${projectId}`)
      .pipe(map(() => void 0));
  }
}
