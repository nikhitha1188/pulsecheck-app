const mongoose = require('mongoose');

const checkSchema = new mongoose.Schema({
  monitor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Monitor',
    required: true,
  },
  status: {
    type: String,
    enum: ['up', 'down', 'degraded'],
    required: true,
  },
  statusCode: {
    type: Number,
    default: null,
  },
  responseTime: {
    type: Number,
    required: true,
    min: 0,
  },
  errorMessage: {
    type: String,
    default: null,
  },
  checkedAt: {
    type: Date,
    default: Date.now,
  },
});

// Speed up "last 50 checks" and uptime aggregation queries per monitor
checkSchema.index({ monitor: 1, checkedAt: -1 });
checkSchema.index({ checkedAt: 1 }, { expireAfterSeconds: 2592000 });

module.exports = mongoose.model('Check', checkSchema);
