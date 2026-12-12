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

async function ensureUniqueMonitorUrl(userId, url, excludeMonitorId) {
  const query = { user: userId, url };
  if (excludeMonitorId) {
    query._id = { $ne: excludeMonitorId };
  }

  if (await Monitor.exists(query)) {
    throw new AppError('You already monitor this URL', 409);
  }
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
  await ensureUniqueMonitorUrl(req.user.id, url);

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
  if (url !== undefined) {
    await ensureUniqueMonitorUrl(req.user.id, url, monitor._id);
    monitor.url = url;
  }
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
  const range = req.query.range || 'latest';
  const rangeDurations = {
    '24h': 24 * 60 * 60 * 1000,
    '7d': 7 * 24 * 60 * 60 * 1000,
  };

  if (range !== 'latest' && !Object.hasOwn(rangeDurations, range)) {
    throw new AppError('Invalid range. Use latest, 24h, or 7d', 400);
  }

  const query = { monitor: monitor._id };
  const limit = range === 'latest' ? 50 : 200;
  if (range !== 'latest') {
    query.checkedAt = { $gte: new Date(Date.now() - rangeDurations[range]) };
  }

  const recentChecks = await Check.find(query)
    .sort({ checkedAt: -1 })
    .limit(limit)
    .lean();

  // Reverse so charts render oldest -> newest from left to right
  const checks = recentChecks.reverse();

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
