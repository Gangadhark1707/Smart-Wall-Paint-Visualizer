const mongoose = require('mongoose');

const COLOR_FAMILIES = [
  'Neutrals',
  'Blues',
  'Greens',
  'Warm',
  'Earthy',
  'Reds',
  'Yellows',
  'Darks'
];

const PAINT_FINISHES = ['Matte', 'Eggshell', 'Satin', 'Semi-Gloss'];

const colorSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80
    },
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      maxlength: 24
    },
    hex: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      match: /^#[0-9A-F]{6}$/
    },
    rgb: {
      r: { type: Number, required: true, min: 0, max: 255 },
      g: { type: Number, required: true, min: 0, max: 255 },
      b: { type: Number, required: true, min: 0, max: 255 }
    },
    family: {
      type: String,
      required: true,
      enum: COLOR_FAMILIES
    },
    finish: {
      type: String,
      enum: PAINT_FINISHES,
      default: 'Matte'
    },
    paletteName: {
      type: String,
      trim: true,
      maxlength: 80,
      default: 'Standard Collection'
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

colorSchema.pre('validate', function computeRgbFromHex() {
  if (this.hex) {
    const normalized = this.hex.trim().toUpperCase();
    this.hex = normalized;
    if (/^#[0-9A-F]{6}$/.test(normalized)) {
      this.rgb = {
        r: parseInt(normalized.slice(1, 3), 16),
        g: parseInt(normalized.slice(3, 5), 16),
        b: parseInt(normalized.slice(5, 7), 16)
      };
    }
  }
});

colorSchema.index({ family: 1, finish: 1, isActive: 1 });
colorSchema.index({ name: 'text', code: 'text', paletteName: 'text' });

module.exports = {
  Color: mongoose.model('Color', colorSchema),
  COLOR_FAMILIES,
  PAINT_FINISHES
};
