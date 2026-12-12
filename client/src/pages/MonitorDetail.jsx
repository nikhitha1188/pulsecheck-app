import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { getErrorMessage } from '../api/axios';
import ResponseChart from '../components/ResponseChart';
import StatusDot from '../components/StatusDot';
import {
  formatDuration,
  formatRelativeTime,
  formatResponseTime,
  formatTimestamp,
  formatUptime,
  getStatusBadge,
} from '../utils/format';

const CHECK_RANGES = [
  { label: 'Latest 50', value: 'latest' },
  { label: '24h', value: '24h' },
  { label: '7d', value: '7d' },
];

export default function MonitorDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [monitor, setMonitor] = useState(null);
  const [checks, setChecks] = useState([]);
  const [checkRange, setCheckRange] = useState('latest');
  const checkRangeRef = useRef('latest');
  const checksRequestId = useRef(0);
  const [incidents, setIncidents] = useState([]);
  const [mttrMs, setMttrMs] = useState(null);
  const [totalIncidents, setTotalIncidents] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [error, setError] = useState('');

  const loadDetail = useCallback(
    async (silent = false) => {
      if (!silent) {
        setLoading(true);
      }

      try {
        const requestId = ++checksRequestId.current;
        const range = checkRangeRef.current;
        const [monitorRes, checksRes, incidentsRes] = await Promise.all([
          api.get(`/monitors/${id}`),
          api.get(`/monitors/${id}/checks`, { params: { range } }),
          api.get(`/monitors/${id}/incidents`),
        ]);
        setMonitor(monitorRes.data.monitor);
        if (requestId === checksRequestId.current) {
          setChecks(checksRes.data.checks || []);
        }
        setIncidents(incidentsRes.data.incidents || []);
        setMttrMs(incidentsRes.data.mttrMs ?? null);
        setTotalIncidents(incidentsRes.data.totalIncidents ?? 0);
        setError('');
      } catch (err) {
        setError(getErrorMessage(err, 'Failed to load monitor details'));
      } finally {
        if (!silent) {
          setLoading(false);
        }
      }
    },
    [id]
  );

  useEffect(() => {
    loadDetail(false);
    const timer = setInterval(() => loadDetail(true), 30000);
    return () => clearInterval(timer);
  }, [loadDetail]);

  async function handleCheckRangeChange(range) {
    if (range === checkRange) return;
    checkRangeRef.current = range;
    setCheckRange(range);
    const requestId = ++checksRequestId.current;
    setError('');

    try {
      const res = await api.get(`/monitors/${id}/checks`, { params: { range } });
      if (requestId === checksRequestId.current) {
        setChecks(res.data.checks || []);
      }
    } catch (err) {
      if (requestId === checksRequestId.current) {
        setError(getErrorMessage(err, 'Failed to load check history'));
      }
    }
  }

  async function handleCheckNow() {
    setBusy(true);
    setError('');
    try {
      await api.post(`/monitors/${id}/ping`);
      await loadDetail(true);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to run check'));
    } finally {
      setBusy(false);
    }
  }

  async function handleTogglePause() {
    if (!monitor) return;
    setBusy(true);
    setError('');
    try {
      const res = await api.put(`/monitors/${id}`, { isActive: !monitor.isActive });
      setMonitor(res.data.monitor);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to update monitor'));
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!monitor) return;
    setBusy(true);
    try {
      await api.delete(`/monitors/${id}`);
      navigate('/dashboard');
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to delete monitor'));
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="page">
        <div className="card empty-state">Loading monitor telemetry...</div>
      </div>
    );
  }

  if (!monitor) {
    return (
      <div className="page">
        <div className="alert alert-error">{error || 'Monitor not found'}</div>
        <Link to="/dashboard" className="btn btn-secondary">
          Back to Dashboard
        </Link>
      </div>
    );
  }

  const badge = getStatusBadge(monitor);
  const recentChecksDesc = [...checks].reverse();

  return (
    <div className="page">
      <div className="breadcrumb">
        <Link to="/dashboard">← Back to Dashboard</Link>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="page-header">
        <div>
          <div className="detail-title-row">
            <h1 className="headline-serif">{monitor.name}</h1>
            <span className={`badge badge-${badge.variant}`}>
              <StatusDot status={badge.dotStatus} lastCheckedAt={monitor.lastCheckedAt} />
              {badge.label}
            </span>
          </div>
          <a href={monitor.url} target="_blank" rel="noreferrer" className="monitor-url">
            {monitor.url}
          </a>
        </div>

        <div className="detail-actions">
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleCheckNow}
            disabled={busy}
          >
            {busy ? 'Checking...' : 'Check Now'}
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleTogglePause}
            disabled={busy}
          >
            {monitor.isActive ? 'Pause' : 'Resume'}
          </button>

          {confirmingDelete ? (
            <>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={handleDelete}
                disabled={busy}
              >
                Confirm delete
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setConfirmingDelete(false)}
                disabled={busy}
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn btn-danger-ghost btn-sm"
              onClick={() => setConfirmingDelete(true)}
              disabled={busy}
            >
              Delete
            </button>
          )}
        </div>
      </div>

      <div className="summary-grid">
        <div className="card summary-card">
          <span className="summary-label">24h Uptime</span>
          <span className="summary-value">{formatUptime(monitor.uptime24h)}</span>
        </div>
        <div className="card summary-card">
          <span className="summary-label">24h Avg / p95 Latency</span>
          <span className="summary-value">
            {formatResponseTime(monitor.avgResponseTime24h)}
            {monitor.p95ResponseTime24h !== null && monitor.p95ResponseTime24h !== undefined
              ? ` / ${monitor.p95ResponseTime24h} ms`
              : ''}
          </span>
        </div>
        <div className="card summary-card">
          <span className="summary-label">MTTR ({totalIncidents} incidents)</span>
          <span className="summary-value">{formatDuration(mttrMs)}</span>
        </div>
        <div className="card summary-card">
          <span className="summary-label">
            Last Checked (slow &gt; {monitor.slowThresholdMs || 1000} ms)
          </span>
          <span className="summary-value summary-time">
            {monitor.lastCheckedAt
              ? formatRelativeTime(monitor.lastCheckedAt)
              : 'Not checked yet'}
          </span>
        </div>
      </div>

      <div className="card chart-card">
        <div className="form-header">
          <h2>Response Time</h2>
          <div className="detail-range-controls" aria-label="Check history range">
            {CHECK_RANGES.map(({ label, value }) => (
              <button
                key={value}
                type="button"
                className={`btn btn-sm ${checkRange === value ? 'btn-secondary' : 'btn-ghost'}`}
                aria-pressed={checkRange === value}
                onClick={() => handleCheckRangeChange(value)}
              >
                {label}
              </button>
            ))}
          </div>
          <span className="muted">Auto-refreshes every 30s</span>
        </div>
        <ResponseChart checks={checks} slowThresholdMs={monitor.slowThresholdMs} />
      </div>

      <div className="card table-card">
        <div className="form-header">
          <h2>Incident Timeline</h2>
          <span className="muted">Auto-grouped consecutive downtime windows</span>
        </div>

        {incidents.length === 0 ? (
          <p className="muted">No outages recorded for this monitor.</p>
        ) : (
          <div className="incident-list">
            {incidents.map((incident, idx) => (
              <div
                key={`${incident.startedAt}-${idx}`}
                className={`incident-item ${incident.resolved ? '' : 'incident-item-open'}`}
              >
                <div className="incident-header">
                  <span className={`badge ${incident.resolved ? 'badge-paused' : 'badge-down'}`}>
                    <StatusDot status={incident.resolved ? 'paused' : 'down'} lastCheckedAt={null} />
                    {incident.resolved ? 'Resolved' : 'Ongoing Outage'}
                  </span>
                  <strong className="incident-duration">
                    {formatDuration(incident.durationMs)}
                  </strong>
                </div>
                <div className="incident-meta">
                  <span>
                    Started {formatTimestamp(incident.startedAt)}
                    {incident.endedAt ? ` · Recovered ${formatTimestamp(incident.endedAt)}` : ''}
                  </span>
                  <span>
                    {incident.failedChecks} failed check{incident.failedChecks === 1 ? '' : 's'}
                    {incident.statusCode ? ` · HTTP ${incident.statusCode}` : ''}
                    {incident.errorMessage ? ` · ${incident.errorMessage}` : ''}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="card table-card">
        <h2>Recent Check History</h2>
        {recentChecksDesc.length === 0 ? (
          <p className="muted">No checks recorded yet.</p>
        ) : (
          <div className="table-scroll">
            <table className="checks-table">
              <thead>
                <tr>
                  <th>Status</th>
                  <th>HTTP Code</th>
                  <th>Response Time</th>
                  <th>Details</th>
                  <th>Checked At</th>
                </tr>
              </thead>
              <tbody>
                {recentChecksDesc.slice(0, 20).map((check) => (
                  <tr key={check._id}>
                    <td>
                      <span className={`badge badge-${check.status}`}>
                        <StatusDot status={check.status} lastCheckedAt={null} />
                        {check.status === 'up'
                          ? 'Up'
                          : check.status === 'degraded'
                            ? 'Degraded'
                            : 'Down'}
                      </span>
                    </td>
                    <td>{check.statusCode ?? '—'}</td>
                    <td>{formatResponseTime(check.responseTime)}</td>
                    <td className="muted">{check.errorMessage || 'OK'}</td>
                    <td>{formatTimestamp(check.checkedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
