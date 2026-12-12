/**
 * Group chronological (oldest-first) check records into discrete outage incidents
 * and compute Mean Time to Recovery (MTTR) across resolved incidents.
 */
function groupIncidents(checks, nowMs = Date.now()) {
  if (!Array.isArray(checks) || checks.length === 0) {
    return {
      incidents: [],
      totalIncidents: 0,
      mttrMs: null,
    };
  }

  const incidents = [];
  let current = null;

  for (const check of checks) {
    if (check.status === 'down') {
      if (!current) {
        current = {
          startedAt: check.checkedAt,
          endedAt: null,
          durationMs: 0,
          resolved: false,
          failedChecks: 1,
          statusCode: check.statusCode ?? null,
          errorMessage: check.errorMessage || null,
        };
      } else {
        current.failedChecks += 1;
        if (current.statusCode === null && check.statusCode !== null && check.statusCode !== undefined) {
          current.statusCode = check.statusCode;
        }
        if (!current.errorMessage && check.errorMessage) {
          current.errorMessage = check.errorMessage;
        }
      }
    } else if (current) {
      current.endedAt = check.checkedAt;
      current.resolved = true;
      current.durationMs = Math.max(
        0,
        new Date(check.checkedAt).getTime() - new Date(current.startedAt).getTime()
      );
      incidents.push(current);
      current = null;
    }
  }

  if (current) {
    current.durationMs = Math.max(0, nowMs - new Date(current.startedAt).getTime());
    incidents.push(current);
  }

  const resolved = incidents.filter((inc) => inc.resolved);
  const mttrMs =
    resolved.length > 0
      ? Math.round(resolved.reduce((sum, inc) => sum + inc.durationMs, 0) / resolved.length)
      : null;

  return {
    incidents: incidents.reverse(),
    totalIncidents: incidents.length,
    mttrMs,
  };
}

module.exports = { groupIncidents };
