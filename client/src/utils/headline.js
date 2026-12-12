import { formatRelativeTime } from './format.js';

/**
 * Find when a currently down monitor first went quiet from its oldest-first recentChecks.
 */
function findWentQuietAt(monitor) {
  const checks = Array.isArray(monitor.recentChecks) ? monitor.recentChecks : [];

  let streakStart = null;
  for (let i = checks.length - 1; i >= 0; i -= 1) {
    if (checks[i].status === 'down') {
      streakStart = checks[i].checkedAt;
    } else if (streakStart !== null) {
      break;
    }
  }

  if (streakStart) return streakStart;

  const firstDown = checks.find((check) => check.status === 'down');
  if (firstDown?.checkedAt) return firstDown.checkedAt;

  return monitor.lastCheckedAt || null;
}

/**
 * Build the dashboard headline and optional outage/slowness sub-line from monitor telemetry.
 */
export function buildHeadline(monitors, nowMs = Date.now()) {
  if (!monitors || monitors.length === 0) {
    return {
      primary: 'Nothing to watch yet.',
      secondary: null,
      tone: 'neutral',
    };
  }

  const total = monitors.length;
  const downMonitors = monitors.filter(
    (monitor) => monitor.isActive !== false && monitor.lastStatus === 'down'
  );
  const degradedMonitors = monitors.filter(
    (monitor) => monitor.isActive !== false && monitor.lastStatus === 'degraded'
  );

  if (downMonitors.length === 0) {
    const primary =
      total === 1 ? 'All 1 site is breathing.' : `All ${total} sites are breathing.`;

    if (degradedMonitors.length > 0) {
      const slowOne = degradedMonitors[0];
      const extra = degradedMonitors.length > 1 ? ` (+${degradedMonitors.length - 1} more)` : '';
      return {
        primary,
        secondary: `${slowOne.name} is responding slowly${extra}.`,
        tone: 'muted',
      };
    }

    return {
      primary,
      secondary: null,
      tone: 'neutral',
    };
  }

  const healthyCount = total - downMonitors.length;
  const primary = `${healthyCount} of ${total} ${total === 1 ? 'site is' : 'sites are'} breathing.`;

  const firstDown = downMonitors[0];
  const quietAt = findWentQuietAt(firstDown);
  const ago = quietAt ? formatRelativeTime(quietAt, nowMs) : 'recently';
  const extraCount = downMonitors.length - 1;
  const suffix = extraCount > 0 ? ` (+${extraCount} more)` : '';

  return {
    primary,
    secondary: `${firstDown.name} went quiet ${ago}${suffix}.`,
    tone: 'down',
  };
}
