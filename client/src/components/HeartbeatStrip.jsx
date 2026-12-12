import { formatRelativeTime } from '../utils/format';

const MAX_BARS = 40;
const MIN_BAR_HEIGHT = 8;
const MAX_BAR_HEIGHT = 30;
const MAX_LATENCY_MS = 1500;

function getBarHeight(check) {
  if (check.status === 'down') {
    return MAX_BAR_HEIGHT;
  }

  if (typeof check.responseTime !== 'number') {
    return 20;
  }

  const ratio = Math.min(Math.max(check.responseTime, 0), MAX_LATENCY_MS) / MAX_LATENCY_MS;
  return Math.round(MIN_BAR_HEIGHT + ratio * (MAX_BAR_HEIGHT - MIN_BAR_HEIGHT));
}

function getBarTitle(check) {
  const ago = formatRelativeTime(check.checkedAt);
  if (check.status === 'down') {
    return `Down · ${ago}`;
  }
  if (check.status === 'degraded') {
    return typeof check.responseTime === 'number'
      ? `${check.responseTime} ms (Slow) · ${ago}`
      : `Degraded · ${ago}`;
  }
  if (typeof check.responseTime === 'number') {
    return `${check.responseTime} ms · ${ago}`;
  }
  return `Up · ${ago}`;
}

export default function HeartbeatStrip({ checks = [] }) {
  const visibleChecks = checks.slice(-MAX_BARS);
  const emptyCount = Math.max(0, MAX_BARS - visibleChecks.length);

  return (
    <div className="heartbeat-strip" aria-label="Recent check history">
      {Array.from({ length: emptyCount }).map((_, idx) => (
        <span
          key={`empty-${idx}`}
          className="heartbeat-bar heartbeat-bar-empty"
          style={{ height: `${MIN_BAR_HEIGHT}px` }}
          title="No check recorded"
        />
      ))}
      {visibleChecks.map((check, idx) => {
        let variant = 'up';
        if (check.status === 'down') variant = 'down';
        else if (check.status === 'degraded') variant = 'degraded';

        return (
          <span
            key={check._id || `${check.checkedAt || 'check'}-${idx}`}
            className={`heartbeat-bar heartbeat-bar-${variant}`}
            style={{ height: `${getBarHeight(check)}px` }}
            title={getBarTitle(check)}
          />
        );
      })}
    </div>
  );
}
