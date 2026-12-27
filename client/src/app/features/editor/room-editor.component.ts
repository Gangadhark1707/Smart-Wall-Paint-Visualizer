import { Component, ElementRef, OnDestroy, OnInit, ViewChild, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DecimalPipe, TitleCasePipe } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { ToastService } from '../../core/services/toast.service';
import { ProjectService } from '../../core/services/project.service';
import {
  BrushStroke,
  RoomProject,
  SelectionPoint,
  SelectionPolygon,
  WallLayer
} from '../../core/models/project.model';

type EditorTool = 'select' | 'polygon' | 'brush' | 'eraser' | 'area-eraser';

interface WallLayerEditorState {
  layerId: string;
  name: string;
  visible: boolean;
  polygons: SelectionPolygon[];
  brushStrokes: BrushStroke[];
  paintEnabled: boolean;
  paintColor: string;
  opacity: number;
  finish: string;
  blendMode: string;
  hexInput: string;
  maskCanvas: HTMLCanvasElement | null;
  cachedPaintCanvas: HTMLCanvasElement | null;
  paintCacheValid: boolean;
}

interface EditorSnapshot {
  layers: {
    layerId: string;
    name: string;
    visible: boolean;
    polygons: SelectionPolygon[];
    brushStrokes: BrushStroke[];
    paintEnabled: boolean;
    paintColor: string;
    opacity: number;
    finish: string;
    blendMode: string;
  }[];
  activeLayerId: string;
}

@Component({
  selector: 'app-room-editor',
  standalone: true,
  imports: [FormsModule, DecimalPipe, TitleCasePipe],
  templateUrl: './room-editor.component.html',
  styleUrl: './room-editor.component.scss'
})
export class RoomEditorComponent implements OnInit, OnDestroy {
  @ViewChild('roomCanvas') roomCanvas?: ElementRef<HTMLCanvasElement>;

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly projectService = inject(ProjectService);
  private readonly toastService = inject(ToastService);

  project: RoomProject | null = null;
  isLoading = true;
  isSaving = false;
  activeTool: EditorTool = 'polygon';
  brushSize = 28;
  eraserSize = 34;

  // Active layer paint controls bound in the right panel
  paintColor = '#4F7F68';
  opacity = 0.65;
  finish = 'Matte';
  blendMode = 'multiply';
  hexInput = '#4F7F68';
  canvasReady = false;

  zoomLevel = 1.0;
  readonly Math = Math;

  zoomIn(): void {
    this.zoomLevel = Math.min(3.0, this.zoomLevel + 0.25);
  }

  zoomOut(): void {
    this.zoomLevel = Math.max(1.0, this.zoomLevel - 0.25);
  }

  resetZoom(): void {
    this.zoomLevel = 1.0;
  }

  readonly finishOptions = ['Matte', 'Eggshell', 'Satin', 'Semi-Gloss'];

  private roomImage: HTMLImageElement | null = null;
  private imageObjectUrl: string | null = null;
  private renderRafId: number | null = null;

  layers: WallLayerEditorState[] = [];
  activeLayerId = '';

  draftPolygon: SelectionPoint[] = [];
  draftAreaEraserPolygon: SelectionPoint[] = [];
  private activeStroke: BrushStroke | null = null;

  history: EditorSnapshot[] = [];
  redoHistory: EditorSnapshot[] = [];

  private naturalWidth = 1;
  private naturalHeight = 1;
  private previewWidth = 1;
  private previewHeight = 1;
  private previewScale = 1.0;
  private readonly MAX_PREVIEW_DIM = 1600;
  private resizeObserver: ResizeObserver | null = null;

  get activeLayer(): WallLayerEditorState | undefined {
    return this.layers.find(l => l.layerId === this.activeLayerId) || this.layers[0];
  }

  ngOnInit(): void {
    const projectId = this.route.snapshot.paramMap.get('projectId');
    if (!projectId) {
      this.toastService.error('Room project was not specified.');
      void this.router.navigate(['/studio']);
      return;
    }
    this.loadProject(projectId);
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    if (this.renderRafId !== null) cancelAnimationFrame(this.renderRafId);
    if (this.imageObjectUrl) URL.revokeObjectURL(this.imageObjectUrl);
  }

  backToProjects(): void {
    void this.router.navigate(['/studio']);
  }

  setTool(tool: EditorTool): void {
    if (tool !== 'polygon') this.draftPolygon = [];
    if (tool !== 'area-eraser') this.draftAreaEraserPolygon = [];
    this.activeTool = tool;
    this.render();
  }

  cancelDraftPolygon(): void {
    this.draftPolygon = [];
    this.render();
  }

  cancelDraftAreaEraser(): void {
    this.draftAreaEraserPolygon = [];
    this.render();
  }

  getToolInstruction(): string {
    const wallName = this.activeLayer?.name || 'Wall';
    switch (this.activeTool) {
      case 'polygon':
        return this.draftPolygon.length === 0
          ? `Click corners around ${wallName} to start the polygon.`
          : `Polygon active on ${wallName} (${this.draftPolygon.length} points). Click near start or 'Close Polygon' to finish.`;
      case 'area-eraser':
        return this.draftAreaEraserPolygon.length === 0
          ? `Click corners around unwanted areas on ${wallName} (windows/doors) to erase.`
          : `Area Eraser active on ${wallName} (${this.draftAreaEraserPolygon.length} points). Click near start or 'Close Eraser Area' to finish.`;
      case 'brush':
        return `Drag on ${wallName} to manually paint selection areas.`;
      case 'eraser':
        return `Drag on ${wallName} to manually erase selection areas.`;
      default:
        return 'Select a tool to begin editing.';
    }
  }

  addLayer(): void {
    const newId = crypto.randomUUID();
    const newLayer: WallLayerEditorState = {
      layerId: newId,
      name: `Wall ${this.layers.length + 1}`,
      visible: true,
      polygons: [],
      brushStrokes: [],
      paintEnabled: false,
      paintColor: '#4F7F68',
      opacity: 0.65,
      finish: 'Matte',
      blendMode: 'multiply',
      hexInput: '#4F7F68',
      maskCanvas: null,
      cachedPaintCanvas: null,
      paintCacheValid: false
    };
    this.layers = [...this.layers, newLayer];
    this.activeLayerId = newId;
    this.syncActiveLayerControls();
    this.commitHistory();
    this.toastService.success(`Added ${newLayer.name}`);
  }

  selectLayer(layerId: string): void {
    if (this.activeLayerId === layerId) return;
    this.activeLayerId = layerId;
    this.draftPolygon = [];
    this.draftAreaEraserPolygon = [];
    this.syncActiveLayerControls();
    this.render();
  }

  toggleLayerVisibility(layerId: string): void {
    const layer = this.layers.find(l => l.layerId === layerId);
    if (!layer) return;
    layer.visible = !layer.visible;
    this.commitHistory();
  }

  deleteLayer(layerId: string): void {
    if (this.layers.length <= 1) {
      this.toastService.error('You must keep at least one wall layer.');
      return;
    }
    const layerToDelete = this.layers.find(l => l.layerId === layerId);
    if (!window.confirm(`Delete "${layerToDelete?.name || 'Wall'}"?`)) return;

    this.layers = this.layers.filter(l => l.layerId !== layerId);
    if (this.activeLayerId === layerId) {
      this.activeLayerId = this.layers[0].layerId;
      this.syncActiveLayerControls();
    }
    this.commitHistory();
    this.toastService.success('Wall layer deleted.');
  }

  private syncActiveLayerControls(): void {
    const layer = this.activeLayer;
    if (!layer) return;
    this.paintColor = layer.paintColor;
    this.hexInput = layer.paintColor;
    this.opacity = layer.opacity;
    this.finish = layer.finish;
    this.blendMode = layer.blendMode;
  }

  onPointerDown(event: PointerEvent): void {
    if (!this.canvasReady || !this.roomCanvas || !this.activeLayer) return;
    event.preventDefault();
    const point = this.getPoint(event);
    const canvas = this.roomCanvas.nativeElement;
    canvas.setPointerCapture(event.pointerId);

    if (this.activeTool === 'polygon') {
      if (this.draftPolygon.length >= 3) {
        const first = this.draftPolygon[0];
        const distance = this.distanceInDisplay(first, point);
        if (distance < 14) {
          this.closePolygon();
          return;
        }
      }
      this.draftPolygon = [...this.draftPolygon, point];
      this.render();
      return;
    }

    if (this.activeTool === 'area-eraser') {
      if (this.draftAreaEraserPolygon.length >= 3) {
        const first = this.draftAreaEraserPolygon[0];
        const distance = this.distanceInDisplay(first, point);
        if (distance < 14) {
          this.closeAreaEraser();
          return;
        }
      }
      this.draftAreaEraserPolygon = [...this.draftAreaEraserPolygon, point];
      this.render();
      return;
    }

    if (this.activeTool === 'brush' || this.activeTool === 'eraser') {
      const rect = canvas.getBoundingClientRect();
      const sizeInCss = this.activeTool === 'brush' ? this.brushSize : this.eraserSize;
      const scale = this.previewWidth / rect.width;
      this.activeStroke = {
        strokeId: crypto.randomUUID(),
        mode: this.activeTool === 'brush' ? 'add' : 'subtract',
        size: Math.max(2, sizeInCss * scale),
        points: [point]
      };
      this.applyStrokePoint(point);
    }
  }

  onPointerMove(event: PointerEvent): void {
    if (!this.activeStroke || !this.canvasReady) return;
    event.preventDefault();
    const point = this.getPoint(event);
    this.activeStroke.points.push(point);
    this.applyStrokePoint(point);
  }

  onPointerUp(event: PointerEvent): void {
    if (!this.activeStroke || !this.activeLayer) return;
    event.preventDefault();
    this.activeLayer.brushStrokes = [...this.activeLayer.brushStrokes, this.activeStroke];
    this.activeStroke = null;
    this.commitHistory();
  }

  closePolygon(): void {
    const layer = this.activeLayer;
    if (!layer || this.draftPolygon.length < 3) {
      this.toastService.error('Add at least three polygon points.');
      return;
    }
    layer.polygons = [...layer.polygons, {
      polygonId: crypto.randomUUID(),
      mode: 'add',
      closed: true,
      vertices: this.draftPolygon.map((point) => ({ ...point }))
    }];
    this.draftPolygon = [];
    this.commitHistory();
  }

  closeAreaEraser(): void {
    const layer = this.activeLayer;
    if (!layer || this.draftAreaEraserPolygon.length < 3) {
      this.toastService.error('Add at least three points for the eraser area.');
      return;
    }
    layer.polygons = [...layer.polygons, {
      polygonId: crypto.randomUUID(),
      mode: 'subtract',
      closed: true,
      vertices: this.draftAreaEraserPolygon.map((point) => ({ ...point }))
    }];
    this.draftAreaEraserPolygon = [];
    this.commitHistory();
  }

  clearSelection(): void {
    const layer = this.activeLayer;
    if (!layer) return;
    if (!layer.polygons.length && !layer.brushStrokes.length && !this.draftPolygon.length && !this.draftAreaEraserPolygon.length) return;
    if (!window.confirm(`Clear selections on "${layer.name}"?`)) return;
    layer.polygons = [];
    layer.brushStrokes = [];
    this.draftPolygon = [];
    this.draftAreaEraserPolygon = [];
    layer.paintEnabled = false;
    this.commitHistory();
  }

  applyPaint(): void {
    const layer = this.activeLayer;
    if (!layer) return;
    const hasSelection = layer.polygons.length > 0 || layer.brushStrokes.length > 0;
    if (!hasSelection) {
      this.toastService.error(`Select a wall area on ${layer.name} before applying paint.`);
      return;
    }
    layer.paintEnabled = true;
    layer.paintCacheValid = false;
    this.commitHistory();
    this.toastService.success(`Paint applied to ${layer.name}`);
  }

  removePaint(): void {
    const layer = this.activeLayer;
    if (!layer || !layer.paintEnabled) return;
    layer.paintEnabled = false;
    layer.paintCacheValid = false;
    this.commitHistory();
  }

  undo(): void {
    if (this.history.length <= 1) return;
    const current = this.history.pop();
    if (current) this.redoHistory.push(current);
    const previous = this.history[this.history.length - 1];
    this.restoreSnapshot(previous);
  }

  redo(): void {
    const snapshot = this.redoHistory.pop();
    if (!snapshot) return;
    this.history.push(snapshot);
    this.restoreSnapshot(snapshot);
  }

  onHexInput(): void {
    const value = this.hexInput.trim();
    if (/^#[0-9A-Fa-f]{6}$/.test(value)) {
      this.paintColor = value.toUpperCase();
      const layer = this.activeLayer;
      if (layer) {
        layer.paintColor = this.paintColor;
        layer.hexInput = this.paintColor;
        layer.paintCacheValid = false;
      }
      this.render();
    }
  }

  onColorInput(): void {
    this.hexInput = this.paintColor.toUpperCase();
    const layer = this.activeLayer;
    if (layer) {
      layer.paintColor = this.paintColor.toUpperCase();
      layer.hexInput = layer.paintColor;
      layer.paintCacheValid = false;
    }
    this.render();
  }

  onOpacityChange(): void {
    const layer = this.activeLayer;
    if (layer) {
      layer.opacity = this.opacity;
    }
    this.render();
  }

  onFinishChange(): void {
    const layer = this.activeLayer;
    if (layer) {
      layer.finish = this.finish;
      layer.paintCacheValid = false;
    }
    this.render();
  }

  onBlendModeChange(): void {
    const layer = this.activeLayer;
    if (layer) {
      layer.blendMode = this.blendMode;
    }
    this.render();
  }

  saveProject(): void {
    if (!this.project || this.isSaving) return;
    this.isSaving = true;

    const wallLayers: WallLayer[] = this.layers.map((layer) => ({
      layerId: layer.layerId,
      name: layer.name,
      visible: layer.visible,
      polygons: layer.polygons,
      selection: {
        polygons: layer.polygons,
        brushStrokes: layer.brushStrokes,
        width: this.naturalWidth,
        height: this.naturalHeight
      },
      mask: {
        imageUrl: 'inline-selection-mask',
        filename: `selection-mask-${layer.layerId}.json`,
        width: this.naturalWidth,
        height: this.naturalHeight,
        featherPx: 1,
        hasBrushEdits: layer.brushStrokes.length > 0
      },
      paint: {
        enabled: layer.paintEnabled,
        paintType: 'solid',
        colorHex: layer.paintColor.toUpperCase(),
        finish: layer.finish,
        opacity: layer.opacity,
        blendMode: layer.blendMode
      }
    }));

    const t0 = performance.now();
    this.projectService.updateProject(this.project.id, {
      title: this.project.title,
      roomType: this.project.roomType,
      wallLayers
    }).subscribe({
      next: (project) => {
        this.project = project;
        this.isSaving = false;
        console.log(`[Performance] saveProject took ${(performance.now() - t0).toFixed(2)}ms`);
        this.toastService.success('Room editing changes saved successfully.');
      },
      error: (error) => {
        this.isSaving = false;
        this.toastService.error(error.message || 'Unable to save room editing changes.');
      }
    });
  }

  private loadProject(projectId: string): void {
    const t0 = performance.now();
    this.projectService.getProject(projectId).subscribe({
      next: (project) => {
        this.project = project;
        this.projectService.getRoomImage(projectId).subscribe({
          next: (blob) => {
            if (this.imageObjectUrl) URL.revokeObjectURL(this.imageObjectUrl);
            this.imageObjectUrl = URL.createObjectURL(blob);
            this.loadRoomImage(project);
            console.log(`[Performance] loadProject and image fetch took ${(performance.now() - t0).toFixed(2)}ms`);
          },
          error: (error) => {
            this.isLoading = false;
            this.toastService.error(error.message || 'Unable to load the room photograph.');
          }
        });
      },
      error: (error) => {
        this.isLoading = false;
        this.toastService.error(error.message || 'Unable to load this room project.');
      }
    });
  }

  private loadRoomImage(project: RoomProject): void {
    if (!this.imageObjectUrl) return;
    const t0 = performance.now();
    const image = new Image();
    image.onload = () => {
      this.roomImage = image;
      this.naturalWidth = image.naturalWidth;
      this.naturalHeight = image.naturalHeight;

      const maxDim = Math.max(this.naturalWidth, this.naturalHeight);
      if (maxDim > this.MAX_PREVIEW_DIM) {
        this.previewScale = this.MAX_PREVIEW_DIM / maxDim;
        this.previewWidth = Math.round(this.naturalWidth * this.previewScale);
        this.previewHeight = Math.round(this.naturalHeight * this.previewScale);
      } else {
        this.previewScale = 1.0;
        this.previewWidth = this.naturalWidth;
        this.previewHeight = this.naturalHeight;
      }

      this.restoreProjectLayers(project);
      this.isLoading = false;
      this.canvasReady = true;
      queueMicrotask(() => this.initializeCanvas());
      console.log(`[Performance] loadRoomImage decode & preview setup took ${(performance.now() - t0).toFixed(2)}ms (Natural: ${this.naturalWidth}x${this.naturalHeight}, Preview: ${this.previewWidth}x${this.previewHeight})`);
    };
    image.onerror = () => {
      this.isLoading = false;
      this.toastService.error('The saved room photograph could not be decoded.');
    };
    image.src = this.imageObjectUrl;
  }

  private restoreProjectLayers(project: RoomProject): void {
    const projectLayers = project.wallLayers ?? [];
    if (projectLayers.length === 0) {
      this.layers = [{
        layerId: crypto.randomUUID(),
        name: 'Wall 1',
        visible: true,
        polygons: [],
        brushStrokes: [],
        paintEnabled: false,
        paintColor: this.paintColor,
        opacity: this.opacity,
        finish: this.finish,
        blendMode: this.blendMode,
        hexInput: this.paintColor,
        maskCanvas: null,
        cachedPaintCanvas: null,
        paintCacheValid: false
      }];
    } else {
      this.layers = projectLayers.map((l, index) => ({
        layerId: l.layerId || crypto.randomUUID(),
        name: l.name || `Wall ${index + 1}`,
        visible: l.visible ?? true,
        polygons: l.selection?.polygons ?? l.polygons ?? [],
        brushStrokes: l.selection?.brushStrokes ?? [],
        paintEnabled: l.paint?.enabled ?? false,
        paintColor: l.paint?.colorHex || '#4F7F68',
        opacity: l.paint?.opacity ?? 0.65,
        finish: l.paint?.finish || 'Matte',
        blendMode: l.paint?.blendMode || 'multiply',
        hexInput: (l.paint?.colorHex || '#4F7F68').toUpperCase(),
        maskCanvas: null,
        cachedPaintCanvas: null,
        paintCacheValid: false
      }));
    }
    this.activeLayerId = this.layers[0].layerId;
    this.syncActiveLayerControls();
    this.history = [this.createSnapshot()];
  }

  private ensureMaskForLayer(layer: WallLayerEditorState): HTMLCanvasElement {
    if (!layer.maskCanvas) {
      layer.maskCanvas = document.createElement('canvas');
      layer.maskCanvas.width = this.previewWidth > 1 ? this.previewWidth : 800;
      layer.maskCanvas.height = this.previewHeight > 1 ? this.previewHeight : 600;
    } else if (this.previewWidth > 1 && (layer.maskCanvas.width !== this.previewWidth || layer.maskCanvas.height !== this.previewHeight)) {
      layer.maskCanvas.width = this.previewWidth;
      layer.maskCanvas.height = this.previewHeight;
      layer.paintCacheValid = false;
    }
    return layer.maskCanvas;
  }

  private initializeCanvas(): void {
    const canvas = this.roomCanvas?.nativeElement;
    if (!canvas || !this.roomImage) return;
    canvas.width = this.previewWidth;
    canvas.height = this.previewHeight;
    canvas.style.aspectRatio = `${this.previewWidth} / ${this.previewHeight}`;

    for (const layer of this.layers) {
      const mask = this.ensureMaskForLayer(layer);
      mask.width = this.previewWidth;
      mask.height = this.previewHeight;
      this.rebuildMaskForLayer(layer);
    }

    this.resizeObserver?.disconnect();
    this.resizeObserver = new ResizeObserver(() => this.render());
    this.resizeObserver.observe(canvas);
    this.render();
  }

  private rebuildMaskForLayer(layer: WallLayerEditorState): void {
    const t0 = performance.now();
    const mask = this.ensureMaskForLayer(layer);
    const ctx = mask.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, mask.width, mask.height);

    for (const polygon of layer.polygons) {
      if (polygon.vertices.length < 3) continue;
      ctx.save();
      ctx.globalCompositeOperation = polygon.mode === 'subtract' ? 'destination-out' : 'source-over';
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      polygon.vertices.forEach((point, index) => {
        const x = point.x * mask.width;
        const y = point.y * mask.height;
        if (index === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    for (const stroke of layer.brushStrokes) {
      if (!stroke.points.length) continue;
      ctx.save();
      ctx.globalCompositeOperation = stroke.mode === 'add' ? 'source-over' : 'destination-out';
      ctx.strokeStyle = '#FFFFFF';
      ctx.fillStyle = '#FFFFFF';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = stroke.size;
      ctx.beginPath();
      stroke.points.forEach((point, index) => {
        const x = point.x * mask.width;
        const y = point.y * mask.height;
        if (index === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      for (const point of stroke.points) {
        ctx.beginPath();
        ctx.arc(point.x * mask.width, point.y * mask.height, stroke.size / 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    layer.paintCacheValid = false;
    console.log(`[Performance] rebuildMaskForLayer (${layer.name}) took ${(performance.now() - t0).toFixed(2)}ms`);
    this.render();
  }

  private applyStrokePoint(point: SelectionPoint): void {
    const layer = this.activeLayer;
    if (!this.activeStroke || !layer) return;
    const mask = this.ensureMaskForLayer(layer);
    const ctx = mask.getContext('2d');
    if (!ctx) return;
    const points = this.activeStroke.points;
    const previous = points.length > 1 ? points[points.length - 2] : points[0];
    ctx.save();
    ctx.globalCompositeOperation = this.activeStroke.mode === 'add' ? 'source-over' : 'destination-out';
    ctx.strokeStyle = '#FFFFFF';
    ctx.fillStyle = '#FFFFFF';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = this.activeStroke.size;
    ctx.beginPath();
    ctx.moveTo(previous.x * mask.width, previous.y * mask.height);
    ctx.lineTo(point.x * mask.width, point.y * mask.height);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(point.x * mask.width, point.y * mask.height, this.activeStroke.size / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    layer.paintCacheValid = false;
    this.render();
  }

  render(): void {
    this.scheduleRender();
  }

  private scheduleRender(): void {
    if (this.renderRafId !== null) return;
    this.renderRafId = requestAnimationFrame(() => {
      this.renderRafId = null;
      this.executeRender();
    });
  }

  private executeRender(): void {
    const t0 = performance.now();
    const canvas = this.roomCanvas?.nativeElement;
    if (!canvas || !this.roomImage) return;

    if (this.previewWidth > 1 && (canvas.width !== this.previewWidth || canvas.height !== this.previewHeight)) {
      canvas.width = this.previewWidth;
      canvas.height = this.previewHeight;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(this.roomImage, 0, 0, canvas.width, canvas.height);

    // Render each visible wall layer independently
    for (const layer of this.layers) {
      if (!layer.visible) continue;
      const mask = this.ensureMaskForLayer(layer);
      if (layer.paintEnabled && mask) {
        if (!layer.cachedPaintCanvas) {
          layer.cachedPaintCanvas = document.createElement('canvas');
        }
        if (layer.cachedPaintCanvas.width !== mask.width || layer.cachedPaintCanvas.height !== mask.height) {
          layer.cachedPaintCanvas.width = mask.width;
          layer.cachedPaintCanvas.height = mask.height;
          layer.paintCacheValid = false;
        }

        if (!layer.paintCacheValid) {
          const tPaint0 = performance.now();
          const paintCtx = layer.cachedPaintCanvas.getContext('2d');
          if (paintCtx) {
            paintCtx.clearRect(0, 0, layer.cachedPaintCanvas.width, layer.cachedPaintCanvas.height);
            paintCtx.drawImage(mask, 0, 0);
            paintCtx.globalCompositeOperation = 'source-in';
            paintCtx.fillStyle = layer.paintColor;
            paintCtx.fillRect(0, 0, layer.cachedPaintCanvas.width, layer.cachedPaintCanvas.height);

            // Apply visual finish effects
            if (layer.finish === 'Eggshell') {
              paintCtx.globalCompositeOperation = 'source-atop';
              paintCtx.fillStyle = 'rgba(255, 255, 255, 0.05)';
              paintCtx.fillRect(0, 0, layer.cachedPaintCanvas.width, layer.cachedPaintCanvas.height);
            } else if (layer.finish === 'Satin') {
              paintCtx.globalCompositeOperation = 'source-atop';
              paintCtx.fillStyle = 'rgba(255, 255, 255, 0.10)';
              paintCtx.fillRect(0, 0, layer.cachedPaintCanvas.width, layer.cachedPaintCanvas.height);
            } else if (layer.finish === 'Semi-Gloss') {
              paintCtx.globalCompositeOperation = 'source-atop';
              paintCtx.fillStyle = 'rgba(255, 255, 255, 0.18)';
              paintCtx.fillRect(0, 0, layer.cachedPaintCanvas.width, layer.cachedPaintCanvas.height);
            }

            paintCtx.globalCompositeOperation = 'source-over';
          }
          layer.paintCacheValid = true;
          console.log(`[Performance] Paint layer generated for ${layer.name} (finish: ${layer.finish}) in ${(performance.now() - tPaint0).toFixed(2)}ms`);
        }

        ctx.save();
        ctx.globalAlpha = layer.opacity;
        const bm = layer.blendMode;
        ctx.globalCompositeOperation =
          bm === 'multiply' ? 'multiply'
          : bm === 'overlay' ? 'overlay'
          : bm === 'color' ? 'color'
          : 'source-over';
        ctx.drawImage(layer.cachedPaintCanvas, 0, 0, canvas.width, canvas.height);
        ctx.restore();
      }
    }

    // Draw finalized polygons for all visible layers
    for (const layer of this.layers) {
      if (!layer.visible) continue;
      const isActive = layer.layerId === this.activeLayerId;
      for (const polygon of layer.polygons) {
        if (polygon.vertices.length < 3) continue;
        if (polygon.mode === 'subtract') continue;
        ctx.save();
        ctx.beginPath();
        polygon.vertices.forEach((point, index) => {
          const x = point.x * canvas.width;
          const y = point.y * canvas.height;
          if (index === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.closePath();
        ctx.strokeStyle = isActive ? '#FFFFFF' : 'rgba(255, 255, 255, 0.6)';
        ctx.lineWidth = Math.max(2, canvas.width / (isActive ? 600 : 800));
        ctx.fillStyle = isActive ? 'rgba(79, 127, 104, 0.22)' : 'rgba(79, 127, 104, 0.10)';
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // Draw draft polygon (add) on active layer
    if (this.draftPolygon.length > 0) {
      ctx.save();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(2, canvas.width / 600);
      ctx.fillStyle = 'rgba(79, 127, 104, 0.22)';
      ctx.beginPath();
      this.draftPolygon.forEach((point, index) => {
        const x = point.x * canvas.width;
        const y = point.y * canvas.height;
        if (index === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      if (this.draftPolygon.length >= 3) ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#2F7252';
      for (const point of this.draftPolygon) {
        const x = point.x * canvas.width;
        const y = point.y * canvas.height;
        ctx.beginPath();
        ctx.arc(x, y, Math.max(5, canvas.width / 220), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // Draw draft area eraser polygon (subtract) on active layer
    if (this.draftAreaEraserPolygon.length > 0) {
      ctx.save();
      ctx.strokeStyle = '#D03232';
      ctx.lineWidth = Math.max(2, canvas.width / 600);
      ctx.fillStyle = 'rgba(220, 50, 50, 0.28)';
      ctx.beginPath();
      this.draftAreaEraserPolygon.forEach((point, index) => {
        const x = point.x * canvas.width;
        const y = point.y * canvas.height;
        if (index === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      if (this.draftAreaEraserPolygon.length >= 3) ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#D03232';
      for (const point of this.draftAreaEraserPolygon) {
        const x = point.x * canvas.width;
        const y = point.y * canvas.height;
        ctx.beginPath();
        ctx.arc(x, y, Math.max(5, canvas.width / 220), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    const renderDuration = performance.now() - t0;
    if (renderDuration > 16) {
      console.log(`[Performance] executeRender took ${renderDuration.toFixed(2)}ms`);
    }
  }

  private getPoint(event: PointerEvent): SelectionPoint {
    const canvas = this.roomCanvas!.nativeElement;
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height))
    };
  }

  private distanceInDisplay(a: SelectionPoint, b: SelectionPoint): number {
    const canvas = this.roomCanvas?.nativeElement;
    if (!canvas) return Infinity;
    const rect = canvas.getBoundingClientRect();
    const ax = a.x * rect.width;
    const ay = a.y * rect.height;
    const bx = b.x * rect.width;
    const by = b.y * rect.height;
    return Math.hypot(ax - bx, ay - by);
  }

  get paintEnabled(): boolean {
    return this.activeLayer?.paintEnabled ?? false;
  }

  onLayerRename(): void {
    this.commitHistory();
  }

  private hasSelection(): boolean {
    return this.layers.some(l => l.polygons.length > 0 || l.brushStrokes.length > 0);
  }

  private createSnapshot(): EditorSnapshot {
    return {
      layers: this.layers.map(l => ({
        layerId: l.layerId,
        name: l.name,
        visible: l.visible,
        polygons: JSON.parse(JSON.stringify(l.polygons)),
        brushStrokes: JSON.parse(JSON.stringify(l.brushStrokes)),
        paintEnabled: l.paintEnabled,
        paintColor: l.paintColor,
        opacity: l.opacity,
        finish: l.finish,
        blendMode: l.blendMode
      })),
      activeLayerId: this.activeLayerId
    };
  }

  commitHistory(): void {
    this.redoHistory = [];
    this.history.push(this.createSnapshot());
    if (this.history.length > 50) this.history.shift();
    if (this.activeLayer) {
      this.rebuildMaskForLayer(this.activeLayer);
    }
  }

  private restoreSnapshot(snapshot: EditorSnapshot): void {
    this.layers = snapshot.layers.map(l => ({
      layerId: l.layerId,
      name: l.name,
      visible: l.visible,
      polygons: JSON.parse(JSON.stringify(l.polygons)),
      brushStrokes: JSON.parse(JSON.stringify(l.brushStrokes)),
      paintEnabled: l.paintEnabled,
      paintColor: l.paintColor,
      opacity: l.opacity,
      finish: l.finish,
      blendMode: l.blendMode,
      hexInput: l.paintColor,
      maskCanvas: null,
      cachedPaintCanvas: null,
      paintCacheValid: false
    }));
    this.activeLayerId = snapshot.activeLayerId;
    if (!this.layers.some(l => l.layerId === this.activeLayerId) && this.layers.length > 0) {
      this.activeLayerId = this.layers[0].layerId;
    }
    this.syncActiveLayerControls();
    this.draftPolygon = [];
    this.draftAreaEraserPolygon = [];
    for (const layer of this.layers) {
      this.rebuildMaskForLayer(layer);
    }
  }
}
