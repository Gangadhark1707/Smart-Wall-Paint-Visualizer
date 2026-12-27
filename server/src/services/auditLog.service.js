const { AuditLog } = require('../models/AuditLog.model');

async function recordAuditLog({
  actorId,
  actorEmail,
  action,
  targetType,
  targetId = null,
  summary,
  beforeState = null,
  afterState = null,
  req = null
}) {
  try {
    const rawUa = req?.get?.('user-agent') || null;
    await AuditLog.create({
      actorId,
      actorEmail,
      action,
      targetType,
      targetId,
      summary: summary.slice(0, 300),
      beforeState,
      afterState,
      ipAddress: req?.ip || null,
      userAgent: rawUa ? rawUa.slice(0, 256) : null
    });
  } catch (err) {
    // Non-blocking audit logging so operational flows stay resilient
    console.warn('[AuditLog] Failed to persist audit event:', err.message);
  }
}

module.exports = {
  recordAuditLog
};
