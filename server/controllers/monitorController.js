const Monitor = require('../models/Monitor');
const Check = require('../models/Check');
const { AppError, asyncHandler } = require('../utils/errors');
const {
  DEFAULT_TELEMETRY,
  getMonitorTelemetryMap,
  getMonitorStatsMap,
} = require('../utils/stats');
const { groupIncidents } = require('../utils/incidents');
const { pingMonitor } = require('../jobs/pingJob');

const DEFAULT_STATS = {
  totalChecks: 0,
  upChecks: 0,
  uptimePercentage: null,
  avgResponseTime: null,
};

/**
 * Fetch a monitor and verify that it belongs to the requesting user.
 */
async function findOwnedMonitor(monitorId, userId) {
  const monitor = await Monitor.findById(monitorId);
  if (!monitor) {
    throw new AppError('Monitor not found', 404);
  }

  if (monitor.user.toString() !== userId) {
    throw new AppError('You do not have permission to access this monitor', 403);
  }

  return monitor;
}

async function enrichMonitor(monitorDoc) {
  const plain = typeof monitorDoc.toObject === 'function' ? monitorDoc.toObject() : monitorDoc;
  const [telemetryMap, statsMap] = await Promise.all([
    getMonitorTelemetryMap([plain._id]),
    getMonitorStatsMap([plain._id]),
  ]);

  const telemetry = telemetryMap.get(plain._id.toString()) || DEFAULT_TELEMETRY;
  const stats = statsMap.get(plain._id.toString()) || DEFAULT_STATS;

  return {
    ...plain,
    ...stats,
    ...telemetry,
  };
}

const getMonitors = asyncHandler(async (req, res) => {
  const monitors = await Monitor.find({ user: req.user.id }).sort({ createdAt: -1 }).lean();
  const telemetryMap = await getMonitorTelemetryMap(monitors.map((m) => m._id));

  const enriched = monitors.map((monitor) => {
    const telemetry = telemetryMap.get(monitor._id.toString()) || DEFAULT_TELEMETRY;
    return { ...monitor, ...telemetry };
  });

  res.status(200).json({ monitors: enriched });
});

const getMonitorById = asyncHandler(async (req, res) => {
  const monitor = await findOwnedMonitor(req.params.id, req.user.id);
  const enriched = await enrichMonitor(monitor);

  res.status(200).json({ monitor: enriched });
});

const createMonitor = asyncHandler(async (req, res) => {
  const { name, url, slowThresholdMs } = req.body;

  const monitor = await Monitor.create({
    user: req.user.id,
    name,
    url,
    ...(slowThresholdMs !== undefined ? { slowThresholdMs } : {}),
  });

  res.status(201).json({
    monitor: {
      ...monitor.toObject(),
      ...DEFAULT_TELEMETRY,
    },
  });
});

const updateMonitor = asyncHandler(async (req, res) => {
  const monitor = await findOwnedMonitor(req.params.id, req.user.id);

  const { name, url, isActive, slowThresholdMs } = req.body;
  if (name !== undefined) monitor.name = name;
  if (url !== undefined) monitor.url = url;
  if (isActive !== undefined) monitor.isActive = isActive;
  if (slowThresholdMs !== undefined) monitor.slowThresholdMs = slowThresholdMs;

  await monitor.save();

  const enriched = await enrichMonitor(monitor);
  res.status(200).json({ monitor: enriched });
});

const deleteMonitor = asyncHandler(async (req, res) => {
  const monitor = await findOwnedMonitor(req.params.id, req.user.id);

  await Check.deleteMany({ monitor: monitor._id });
  await monitor.deleteOne();

  res.status(200).json({ message: 'Monitor and its check history deleted' });
});

const getMonitorChecks = asyncHandler(async (req, res) => {
  const monitor = await findOwnedMonitor(req.params.id, req.user.id);

  const latestChecks = await Check.find({ monitor: monitor._id })
    .sort({ checkedAt: -1 })
    .limit(50)
    .lean();

  // Reverse so charts render oldest -> newest from left to right
  const checks = latestChecks.reverse();

  res.status(200).json({ checks });
});

const getMonitorStats = asyncHandler(async (req, res) => {
  const monitor = await findOwnedMonitor(req.params.id, req.user.id);
  const [statsMap, telemetryMap] = await Promise.all([
    getMonitorStatsMap([monitor._id]),
    getMonitorTelemetryMap([monitor._id]),
  ]);

  const stats = statsMap.get(monitor._id.toString()) || DEFAULT_STATS;
  const telemetry = telemetryMap.get(monitor._id.toString()) || DEFAULT_TELEMETRY;

  res.status(200).json({
    monitorId: monitor._id.toString(),
    ...stats,
    uptime24h: telemetry.uptime24h,
    avgResponseTime24h: telemetry.avgResponseTime24h,
    p95ResponseTime24h: telemetry.p95ResponseTime24h,
  });
});

const getMonitorIncidents = asyncHandler(async (req, res) => {
  const monitor = await findOwnedMonitor(req.params.id, req.user.id);

  const recentDesc = await Check.find({ monitor: monitor._id })
    .sort({ checkedAt: -1 })
    .limit(500)
    .lean();

  const chronological = recentDesc.reverse();
  const summary = groupIncidents(chronological);

  res.status(200).json({
    monitorId: monitor._id.toString(),
    ...summary,
  });
});

const triggerMonitorCheck = asyncHandler(async (req, res) => {
  const monitor = await findOwnedMonitor(req.params.id, req.user.id);
  const check = await pingMonitor(monitor);
  const updated = await Monitor.findById(monitor._id).lean();
  const enriched = await enrichMonitor(updated);

  res.status(200).json({
    check,
    monitor: enriched,
  });
});

module.exports = {
  getMonitors,
  getMonitorById,
  createMonitor,
  updateMonitor,
  deleteMonitor,
  getMonitorChecks,
  getMonitorStats,
  getMonitorIncidents,
  triggerMonitorCheck,
};
