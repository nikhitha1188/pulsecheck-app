const mongoose = require('mongoose');
const Check = require('../models/Check');

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;
const RECENT_CHECKS_LIMIT = 40;

const DEFAULT_TELEMETRY = {
  uptime24h: null,
  avgResponseTime24h: null,
  p95ResponseTime24h: null,
  recentChecks: [],
};

/**
 * Compute the 95th percentile from an array of numeric response times.
 */
function calculateP95(values) {
  if (!values || values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.ceil(0.95 * sorted.length) - 1);
  return Math.round(sorted[index]);
}

/**
 * Fetch 24-hour uptime/latency stats (including p95) and the last 40 checks (oldest first)
 * for a batch of monitor IDs using the compound index on { monitor: 1, checkedAt: -1 }.
 */
async function getMonitorTelemetryMap(monitorIds) {
  if (!monitorIds || monitorIds.length === 0) {
    return new Map();
  }

  const objectIds = monitorIds.map((id) =>
    typeof id === 'string' ? new mongoose.Types.ObjectId(id) : id
  );

  const since24h = new Date(Date.now() - TWENTY_FOUR_HOURS_MS);

  const [statsRows, recentRows] = await Promise.all([
    Check.aggregate([
      {
        $match: {
          monitor: { $in: objectIds },
          checkedAt: { $gte: since24h },
        },
      },
      {
        $group: {
          _id: '$monitor',
          totalChecks24h: { $sum: 1 },
          // Both 'up' and slow 'degraded' responses remain reachable for uptime %
          availableChecks24h: {
            $sum: { $cond: [{ $ne: ['$status', 'down'] }, 1, 0] },
          },
          avgResponseTime24h: { $avg: '$responseTime' },
          responseTimes24h: { $push: '$responseTime' },
        },
      },
    ]),
    Check.aggregate([
      { $match: { monitor: { $in: objectIds } } },
      { $sort: { monitor: 1, checkedAt: -1 } },
      {
        $group: {
          _id: '$monitor',
          recentChecks: {
            $topN: {
              n: RECENT_CHECKS_LIMIT,
              sortBy: { checkedAt: -1 },
              output: {
                status: '$status',
                responseTime: '$responseTime',
                checkedAt: '$checkedAt',
              },
            },
          },
        },
      },
    ]),
  ]);

  const telemetryMap = new Map();
  for (const id of objectIds) {
    telemetryMap.set(id.toString(), {
      uptime24h: null,
      avgResponseTime24h: null,
      p95ResponseTime24h: null,
      recentChecks: [],
    });
  }

  for (const row of statsRows) {
    const entry = telemetryMap.get(row._id.toString());
    if (!entry) continue;

    entry.uptime24h =
      row.totalChecks24h > 0
        ? Math.round((row.availableChecks24h / row.totalChecks24h) * 10000) / 100
        : null;
    entry.avgResponseTime24h =
      row.avgResponseTime24h !== null && row.avgResponseTime24h !== undefined
        ? Math.round(row.avgResponseTime24h)
        : null;
    entry.p95ResponseTime24h = calculateP95(row.responseTimes24h);
  }

  for (const row of recentRows) {
    const entry = telemetryMap.get(row._id.toString());
    if (!entry) continue;

    // Reverse newest-first $topN output so callers receive oldest-first order
    entry.recentChecks = [...row.recentChecks].reverse();
  }

  return telemetryMap;
}

/**
 * Compute all-time uptime percentage and average response time for monitor detail stats.
 */
async function getMonitorStatsMap(monitorIds) {
  if (!monitorIds || monitorIds.length === 0) {
    return new Map();
  }

  const objectIds = monitorIds.map((id) =>
    typeof id === 'string' ? new mongoose.Types.ObjectId(id) : id
  );

  const rows = await Check.aggregate([
    { $match: { monitor: { $in: objectIds } } },
    {
      $group: {
        _id: '$monitor',
        totalChecks: { $sum: 1 },
        upChecks: {
          $sum: { $cond: [{ $ne: ['$status', 'down'] }, 1, 0] },
        },
        avgResponseTime: { $avg: '$responseTime' },
      },
    },
  ]);

  const statsMap = new Map();
  for (const row of rows) {
    const uptimePercentage =
      row.totalChecks > 0
        ? Math.round((row.upChecks / row.totalChecks) * 10000) / 100
        : null;

    statsMap.set(row._id.toString(), {
      totalChecks: row.totalChecks,
      upChecks: row.upChecks,
      uptimePercentage,
      avgResponseTime:
        row.avgResponseTime !== null && row.avgResponseTime !== undefined
          ? Math.round(row.avgResponseTime)
          : null,
    });
  }

  return statsMap;
}

module.exports = {
  DEFAULT_TELEMETRY,
  calculateP95,
  getMonitorTelemetryMap,
  getMonitorStatsMap,
};
