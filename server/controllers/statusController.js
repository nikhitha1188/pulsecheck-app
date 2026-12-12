const User = require('../models/User');
const Monitor = require('../models/Monitor');
const { AppError, asyncHandler } = require('../utils/errors');
const { DEFAULT_TELEMETRY, getMonitorTelemetryMap } = require('../utils/stats');

const getPublicStatus = asyncHandler(async (req, res) => {
  const username = String(req.params.username || '')
    .trim()
    .toLowerCase();

  const user = await User.findOne({ username }).select('_id username').lean();
  if (!user) {
    throw new AppError('Status page not found', 404);
  }

  const monitors = await Monitor.find({ user: user._id })
    .select('_id name lastStatus lastCheckedAt')
    .sort({ createdAt: -1 })
    .lean();

  const telemetryMap = await getMonitorTelemetryMap(monitors.map((m) => m._id));

  // Strictly expose only public-safe status fields (no URLs, emails, or IDs)
  const publicMonitors = monitors.map((monitor) => {
    const telemetry = telemetryMap.get(monitor._id.toString()) || DEFAULT_TELEMETRY;
    return {
      name: monitor.name,
      lastStatus: monitor.lastStatus,
      lastCheckedAt: monitor.lastCheckedAt,
      uptime24h: telemetry.uptime24h,
      recentChecks: telemetry.recentChecks.map(({ status, checkedAt }) => ({
        status,
        checkedAt,
      })),
    };
  });

  res.status(200).json({
    username: user.username,
    monitors: publicMonitors,
  });
});

module.exports = { getPublicStatus };
