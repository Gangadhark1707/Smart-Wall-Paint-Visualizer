export interface RoomProject {
  id: string;
  title: string;
  roomType: string;
  imageUrl: string;
  previewImageUrl?: string | null;
  width?: number;
  height?: number;
  sizeBytes?: number;
  wallLayerCount?: number;
  wallLayers?: WallLayer[];
  createdAt: string;
  updatedAt?: string;
}

export interface SelectionPoint {
  x: number;
  y: number;
}

export interface SelectionPolygon {
  polygonId: string;
  mode: 'add' | 'subtract';
  closed: boolean;
  vertices: SelectionPoint[];
}

export interface BrushStroke {
  strokeId: string;
  mode: 'add' | 'subtract';
  size: number;
  points: SelectionPoint[];
}

export interface WallLayerSelection {
  polygons?: SelectionPolygon[];
  brushStrokes?: BrushStroke[];
  width: number;
  height: number;
}

export interface WallLayer {
  layerId: string;
  name: string;
  visible: boolean;
  polygons?: SelectionPolygon[];
  selection?: WallLayerSelection;
  mask?: {
    imageUrl: string;
    filename: string;
    width: number;
    height: number;
    featherPx: number;
    hasBrushEdits: boolean;
  };
  paint: {
    enabled?: boolean;
    paintType: 'solid';
    colorHex: string;
    finish: string;
    opacity: number;
    blendMode: string;
  };
}
