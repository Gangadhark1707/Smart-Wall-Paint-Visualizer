const mongoose = require('mongoose');

const AUDIT_ACTIONS = [
  'ADMIN_LOGIN',
  'USER_ROLE_UPDATED',
  'USER_STATUS_UPDATED',
  'USER_DELETED',
  'COLOR_CREATED',
  'COLOR_UPDATED',
  'COLOR_DELETED',
  'PATTERN_CREATED',
  'PATTERN_UPDATED',
  'PATTERN_DELETED',
  'PROJECT_ADMIN_DELETED'
];

const AUDIT_TARGET_TYPES = ['auth', 'user', 'color', 'pattern', 'project'];

const auditLogSchema = new mongoose.Schema({
  actorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  actorEmail: {
    type: String,
    required: true,
    trim: true
  },
  action: {
    type: String,
    required: true,
    enum: AUDIT_ACTIONS
  },
  targetType: {
    type: String,
    required: true,
    enum: AUDIT_TARGET_TYPES
  },
  targetId: {
    type: mongoose.Schema.Types.ObjectId,
    default: null
  },
  summary: {
    type: String,
    required: true,
    maxlength: 300
  },
  beforeState: {
    type: mongoose.Schema.Types.Mixed,
    default: null
  },
  afterState: {
    type: mongoose.Schema.Types.Mixed,
    default: null
  },
  ipAddress: {
    type: String,
    default: null
  },
  userAgent: {
    type: String,
    default: null
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ actorId: 1, createdAt: -1 });
auditLogSchema.index({ targetType: 1, action: 1, createdAt: -1 });

module.exports = {
  AuditLog: mongoose.model('AuditLog', auditLogSchema),
  AUDIT_ACTIONS,
  AUDIT_TARGET_TYPES
};
