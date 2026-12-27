const mongoose = require('mongoose');

const PATTERN_CATEGORIES = ['Stripes', 'Geometric', 'Textured', 'Accent', 'Floral'];
const PATTERN_SOURCE_TYPES = ['procedural', 'image'];
const PROCEDURAL_PATTERN_KINDS = [
  'vertical-stripes',
  'horizontal-stripes',
  'diagonal-stripes',
  'chevron',
  'checker',
  'polka-dot',
  'wainscot-border'
];

const patternSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80
    },
    category: {
      type: String,
      required: true,
      enum: PATTERN_CATEGORIES
    },
    sourceType: {
      type: String,
      required: true,
      enum: PATTERN_SOURCE_TYPES
    },
    imageUrl: {
      type: String,
      default: null,
      validate: {
        validator: function hasImageWhenImageType(value) {
          if (this.sourceType === 'image') {
            return typeof value === 'string' && value.trim().length > 0;
          }
          return true;
        },
        message: 'imageUrl is required when sourceType is "image"'
      }
    },
    proceduralConfig: {
      patternKind: {
        type: String,
        enum: [...PROCEDURAL_PATTERN_KINDS, null],
        default: null
      },
      tileSize: {
        type: Number,
        min: 16,
        max: 512,
        default: 64
      },
      strokeWidth: {
        type: Number,
        min: 1,
        max: 128,
        default: 16
      },
      gap: {
        type: Number,
        min: 1,
        max: 256,
        default: 16
      }
    },
    defaultScale: {
      type: Number,
      min: 0.25,
      max: 4.0,
      default: 1.0
    },
    tintable: {
      type: Boolean,
      default: true
    },
    isActive: {
      type: Boolean,
      default: true
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    }
  },
  {
    timestamps: true
  }
);

patternSchema.pre('validate', function validateProceduralConfig() {
  if (this.sourceType === 'procedural' && !this.proceduralConfig?.patternKind) {
    this.invalidate('proceduralConfig.patternKind', 'patternKind is required for procedural patterns');
  }
});

patternSchema.index({ category: 1, isActive: 1 });
patternSchema.index({ name: 'text' });

module.exports = {
  Pattern: mongoose.model('Pattern', patternSchema),
  PATTERN_CATEGORIES,
  PATTERN_SOURCE_TYPES,
  PROCEDURAL_PATTERN_KINDS
};
