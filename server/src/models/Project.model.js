const mongoose = require('mongoose');
const { PAINT_FINISHES } = require('./Color.model');

const ROOM_TYPES = [
  'Living Room',
  'Bedroom',
  'Kitchen',
  'Bathroom',
  'Office',
  'Exterior',
  'Other'
];

const BLEND_MODES = ['realistic', 'multiply', 'overlay', 'color'];
const MAX_WALL_LAYERS = 12;

const vertexSchema = new mongoose.Schema(
  {
    x: { type: Number, required: true, min: 0 },
    y: { type: Number, required: true, min: 0 }
  },
  { _id: false }
);

const polygonSchema = new mongoose.Schema(
  {
    polygonId: { type: String, required: true, trim: true },
    mode: { type: String, enum: ['add', 'subtract'], default: 'add' },
    closed: { type: Boolean, default: true },
    vertices: {
      type: [vertexSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length >= 3,
        message: 'Each polygon must contain at least 3 vertices'
      }
    }
  },
  { _id: false }
);

const brushPointSchema = new mongoose.Schema(
  {
    x: { type: Number, required: true, min: 0 },
    y: { type: Number, required: true, min: 0 }
  },
  { _id: false }
);

const brushStrokeSchema = new mongoose.Schema(
  {
    strokeId: { type: String, required: true, trim: true },
    mode: { type: String, enum: ['add', 'subtract'], default: 'add' },
    size: { type: Number, required: true, min: 1 },
    points: { type: [brushPointSchema], default: [] }
  },
  { _id: false }
);

const selectionSchema = new mongoose.Schema(
  {
    polygons: { type: [polygonSchema], default: [] },
    brushStrokes: { type: [brushStrokeSchema], default: [] },
    width: { type: Number, required: true, min: 1 },
    height: { type: Number, required: true, min: 1 }
  },
  { _id: false }
);

const wallLayerSchema = new mongoose.Schema(
  {
    layerId: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    visible: { type: Boolean, default: true },
    mask: {
      imageUrl: { type: String, required: true },
      filename: { type: String, required: true },
      width: { type: Number, required: true, min: 1 },
      height: { type: Number, required: true, min: 1 },
      featherPx: { type: Number, min: 0, max: 20, default: 1 },
      hasBrushEdits: { type: Boolean, default: false }
    },
    polygons: {
      type: [polygonSchema],
      default: []
    },
    selection: {
      type: selectionSchema,
      default: null
    },
    paint: {
      enabled: {
        type: Boolean,
        default: true
      },
      paintType: {
        type: String,
        required: true,
        enum: ['solid', 'pattern'],
        default: 'solid'
      },
      colorId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Color',
        default: null
      },
      colorHex: {
        type: String,
        required: true,
        uppercase: true,
        trim: true,
        match: /^#[0-9A-F]{6}$/
      },
      finish: {
        type: String,
        enum: PAINT_FINISHES,
        default: 'Matte'
      },
      opacity: {
        type: Number,
        required: true,
        min: 0.05,
        max: 1.0,
        default: 0.8
      },
      blendMode: {
        type: String,
        enum: BLEND_MODES,
        default: 'realistic'
      },
      pattern: {
        patternId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Pattern',
          default: null
        },
        secondaryHex: {
          type: String,
          uppercase: true,
          trim: true,
          match: /^#[0-9A-F]{6}$/,
          default: '#FFFFFF'
        },
        scale: { type: Number, min: 0.25, max: 4.0, default: 1.0 },
        rotation: { type: Number, min: 0, max: 360, default: 0 },
        offsetX: { type: Number, default: 0 },
        offsetY: { type: Number, default: 0 }
      }
    }
  },
  { _id: false }
);

const projectSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 100,
      default: 'Untitled Room'
    },
    roomType: {
      type: String,
      enum: ROOM_TYPES,
      default: 'Living Room'
    },
    originalImage: {
      url: { type: String, required: true },
      filename: { type: String, required: true },
      width: { type: Number, required: true, min: 1 },
      height: { type: Number, required: true, min: 1 },
      mimeType: { type: String, required: true, enum: ['image/jpeg', 'image/png'] },
      sizeBytes: { type: Number, required: true, min: 1 }
    },
    previewImageUrl: {
      type: String,
      default: null
    },
    wallLayers: {
      type: [wallLayerSchema],
      default: [],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length <= MAX_WALL_LAYERS,
        message: `A project cannot exceed ${MAX_WALL_LAYERS} wall layers`
      }
    }
  },
  {
    timestamps: true
  }
);

projectSchema.index({ userId: 1, updatedAt: -1 });
projectSchema.index({ roomType: 1 });
projectSchema.index({ 'wallLayers.paint.colorId': 1 });
projectSchema.index({ 'wallLayers.paint.pattern.patternId': 1 });

module.exports = {
  Project: mongoose.model('Project', projectSchema),
  ROOM_TYPES,
  BLEND_MODES,
  MAX_WALL_LAYERS
};
