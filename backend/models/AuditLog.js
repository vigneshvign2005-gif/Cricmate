const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema(
  {
    actorUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    action: { type: String, required: true },
    entityType: { type: String, required: true },
    entityId: { type: String, default: null },
    details: { type: String, default: null },
  },
  { timestamps: true, collection: 'auditLogs' }
);

module.exports = mongoose.model('AuditLog', auditLogSchema);
