export function formatTimestamp(value) {
  if (!value) return 'Not checked yet';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Unknown';
  return date.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function formatShortTime(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatRelativeTime(value, nowMs = Date.now()) {
  if (!value) return 'not checked yet';
  const ts = new Date(value).getTime();
  if (Number.isNaN(ts)) return 'unknown';

  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 45) return 'just now';

  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} min ago`;

  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} hr ago`;

  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay} day${diffDay === 1 ? '' : 's'} ago`;
}

export function formatUptime(uptimePercentage) {
  if (uptimePercentage === null || uptimePercentage === undefined) {
    return '—';
  }
  return `${uptimePercentage.toFixed(2).replace(/\.00$/, '')}%`;
}

export function formatResponseTime(ms) {
  if (ms === null || ms === undefined) {
    return '—';
  }
  return `${ms} ms`;
}

export function formatDuration(ms) {
  if (ms === null || ms === undefined) return '—';
  const totalSec = Math.max(0, Math.round(ms / 1000));
  if (totalSec < 60) return `${totalSec}s`;
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  if (mins < 60) return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return remMins > 0 ? `${hrs}h ${remMins}m` : `${hrs}h`;
}

export function getStatusBadge(monitor) {
  if (monitor.isActive === false) {
    return { label: 'Paused', variant: 'paused', dotStatus: 'paused' };
  }
  if (monitor.lastStatus === 'up') {
    return { label: 'Up', variant: 'up', dotStatus: 'up' };
  }
  if (monitor.lastStatus === 'degraded') {
    return { label: 'Degraded', variant: 'degraded', dotStatus: 'degraded' };
  }
  if (monitor.lastStatus === 'down') {
    return { label: 'Down', variant: 'down', dotStatus: 'down' };
  }
  return { label: 'Pending', variant: 'pending', dotStatus: 'pending' };
}
