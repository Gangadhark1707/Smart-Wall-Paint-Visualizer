import { Component, inject, OnDestroy, OnInit } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ToastService } from '../../core/services/toast.service';
import { ProjectService, ProjectUploadResult } from '../../core/services/project.service';
import { RoomProject } from '../../core/models/project.model';
import { Router } from '@angular/router';

@Component({
  selector: 'app-studio',
  standalone: true,
  imports: [FormsModule, DatePipe],
  templateUrl: './studio.component.html',
  styleUrl: './studio.component.scss'
})
export class StudioComponent implements OnInit, OnDestroy {
  private readonly projectService = inject(ProjectService);
  private readonly toastService = inject(ToastService);
  private readonly router = inject(Router);

  readonly roomTypes = [
    'Living Room',
    'Bedroom',
    'Kitchen',
    'Bathroom',
    'Office',
    'Exterior',
    'Other'
  ];

  title = '';
  roomType = 'Living Room';
  selectedFile: File | null = null;
  previewUrl: string | null = null;
  uploadedImageUrl: string | null = null;
  uploadedProject: RoomProject | null = null;
  isUploading = false;
  uploadProgress = 0;
  savedProjects: RoomProject[] = [];
  isLoadingProjects = false;
  projectsLoadError: string | null = null;
  deletingProjectId: string | null = null;
  projectImageUrls = new Map<string, string>();

  private previewObjectUrl: string | null = null;
  private uploadedObjectUrl: string | null = null;

  ngOnInit(): void {
    this.loadSavedProjects();
  }

  ngOnDestroy(): void {
    this.revokePreviewUrl();
    this.revokeUploadedUrl();
    for (const objectUrl of this.projectImageUrls.values()) {
      URL.revokeObjectURL(objectUrl);
    }
    this.projectImageUrls.clear();
  }

  loadSavedProjects(): void {
    this.isLoadingProjects = true;
    this.projectsLoadError = null;

    this.projectService.listProjects().subscribe({
      next: (projects) => {
        const activeIds = new Set(projects.map((project) => project.id));
        for (const projectId of this.projectImageUrls.keys()) {
          if (!activeIds.has(projectId)) {
            this.revokeProjectImageUrl(projectId);
          }
        }
        this.savedProjects = projects;
        this.isLoadingProjects = false;
        for (const project of projects) {
          this.loadSavedProjectThumbnail(project);
        }
      },
      error: (error) => {
        this.isLoadingProjects = false;
        this.projectsLoadError =
          error.message || 'Saved projects could not be loaded.';
      }
    });
  }

  openProject(project: RoomProject): void {
    void this.router.navigate(['/editor', project.id]);
  }

  deleteProject(project: RoomProject): void {
    if (!window.confirm(`Delete "${project.title}"? This also removes its room image.`)) {
      return;
    }

    this.deletingProjectId = project.id;
    this.projectService.deleteProject(project.id).subscribe({
      next: () => {
        this.savedProjects = this.savedProjects.filter((item) => item.id !== project.id);
        this.revokeProjectImageUrl(project.id);
        if (this.uploadedProject?.id === project.id) {
          this.uploadedProject = null;
          this.revokeUploadedUrl();
          this.uploadedImageUrl = null;
        }
        this.deletingProjectId = null;
        this.toastService.success('Room project deleted.');
      },
      error: (error) => {
        this.deletingProjectId = null;
        this.toastService.error(error.message || 'Unable to delete this project.');
      }
    });
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;

    this.revokePreviewUrl();
    this.previewUrl = null;
    this.selectedFile = null;

    if (!file) return;

    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      this.toastService.error('Only JPG and PNG images are supported.');
      input.value = '';
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      this.toastService.error('Room image must be 10 MB or smaller.');
      input.value = '';
      return;
    }

    this.selectedFile = file;
    this.previewObjectUrl = URL.createObjectURL(file);
    this.previewUrl = this.previewObjectUrl;
  }

  upload(): void {
    if (this.isUploading) {
      return;
    }

    if (!this.selectedFile) {
      this.toastService.error('Please select a room image.');
      return;
    }

    const title = this.title.trim();
    if (!title || title.length > 100) {
      this.toastService.error('Enter a room title between 1 and 100 characters.');
      return;
    }

    this.isUploading = true;
    this.uploadProgress = 0;

    this.projectService.createRoomProject(title, this.roomType, this.selectedFile).subscribe({
      next: (result: ProjectUploadResult) => {
        this.uploadProgress = result.progress;
        if (result.project) {
          this.uploadedProject = result.project;
          this.loadPrivateRoomImage(result.project.id);
          this.loadSavedProjects();
          this.toastService.success('Room project created successfully.');
        }
      },
      error: (error) => {
        this.isUploading = false;
        this.uploadProgress = 0;
        this.toastService.error(error.message || 'Unable to upload the room image.');
      }
    });
  }

  private loadPrivateRoomImage(projectId: string): void {
    this.projectService.getRoomImage(projectId).subscribe({
      next: (blob) => {
        this.revokeUploadedUrl();
        this.uploadedObjectUrl = URL.createObjectURL(blob);
        this.uploadedImageUrl = this.uploadedObjectUrl;
        this.isUploading = false;
        this.uploadProgress = 100;
      },
      error: (error) => {
        this.isUploading = false;
        this.toastService.error(error.message || 'Room project saved, but the image could not be loaded.');
      }
    });
  }

  private loadSavedProjectThumbnail(project: RoomProject): void {
    this.projectService.getRoomImage(project.id).subscribe({
      next: (blob) => {
        this.revokeProjectImageUrl(project.id);
        this.projectImageUrls.set(project.id, URL.createObjectURL(blob));
      },
      error: () => {
        this.revokeProjectImageUrl(project.id);
      }
    });
  }

  private revokeProjectImageUrl(projectId: string): void {
    const objectUrl = this.projectImageUrls.get(projectId);
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
      this.projectImageUrls.delete(projectId);
    }
  }

  private revokePreviewUrl(): void {
    if (this.previewObjectUrl) {
      URL.revokeObjectURL(this.previewObjectUrl);
      this.previewObjectUrl = null;
    }
  }

  private revokeUploadedUrl(): void {
    if (this.uploadedObjectUrl) {
      URL.revokeObjectURL(this.uploadedObjectUrl);
      this.uploadedObjectUrl = null;
    }
  }
}
