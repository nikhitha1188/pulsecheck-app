const mongoose = require('mongoose');

const monitorSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Monitor name is required'],
      trim: true,
      maxlength: [100, 'Monitor name must be at most 100 characters'],
    },
    url: {
      type: String,
      required: [true, 'Monitor URL is required'],
      trim: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    slowThresholdMs: {
      type: Number,
      default: 1000,
      min: 100,
      max: 30000,
    },
    lastStatus: {
      type: String,
      enum: ['up', 'down', 'degraded', 'pending'],
      default: 'pending',
    },
    lastCheckedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Monitor', monitorSchema);
