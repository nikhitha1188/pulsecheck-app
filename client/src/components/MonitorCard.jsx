import { useState } from 'react';
import { Link } from 'react-router-dom';
import StatusDot from './StatusDot';
import HeartbeatStrip from './HeartbeatStrip';
import {
  formatRelativeTime,
  formatResponseTime,
  formatUptime,
  getStatusBadge,
} from '../utils/format';

export default function MonitorCard({
  monitor,
  onTogglePause,
  onDelete,
  onEdit,
  onCheckNow,
  busyId,
}) {
  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [editName, setEditName] = useState(monitor.name);
  const [editUrl, setEditUrl] = useState(monitor.url);
  const [editThreshold, setEditThreshold] = useState(String(monitor.slowThresholdMs || 1000));

  const badge = getStatusBadge(monitor);
  const isBusy = busyId === monitor._id;
  const isDown = monitor.isActive && monitor.lastStatus === 'down';

  async function handleSaveEdit(e) {
    e.preventDefault();
    const ok = await onEdit(monitor._id, {
      name: editName.trim(),
      url: editUrl.trim(),
      slowThresholdMs: Number(editThreshold),
    });
    if (ok) {
      setEditing(false);
    }
  }

  return (
    <article className={`card monitor-card ${isDown ? 'monitor-card-down' : ''}`}>
      <div className="monitor-card-top">
        <div className="monitor-title-wrap">
          <Link to={`/monitors/${monitor._id}`} className="monitor-title">
            {monitor.name}
          </Link>
          <a
            href={monitor.url}
            target="_blank"
            rel="noreferrer"
            className="monitor-url"
            title={monitor.url}
          >
            {monitor.url}
          </a>
        </div>
        <span className={`badge badge-${badge.variant}`}>
          <StatusDot status={badge.dotStatus} lastCheckedAt={monitor.lastCheckedAt} />
          {badge.label}
        </span>
      </div>

      {editing ? (
        <form className="inline-edit-form" onSubmit={handleSaveEdit}>
          <input
            type="text"
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
            placeholder="Monitor name"
            required
          />
          <input
            type="url"
            value={editUrl}
            onChange={(e) => setEditUrl(e.target.value)}
            placeholder="https://example.com"
            required
          />
          <input
            type="number"
            min={100}
            max={30000}
            step={100}
            value={editThreshold}
            onChange={(e) => setEditThreshold(e.target.value)}
            placeholder="Slow threshold (ms)"
            required
          />
          <div className="inline-edit-actions">
            <button type="submit" className="btn btn-primary btn-sm" disabled={isBusy}>
              Save
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setEditName(monitor.name);
                setEditUrl(monitor.url);
                setEditThreshold(String(monitor.slowThresholdMs || 1000));
                setEditing(false);
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <>
          <div className="monitor-metrics">
            <div className="metric">
              <span className="metric-label">24h Uptime</span>
              <span className="metric-value">{formatUptime(monitor.uptime24h)}</span>
            </div>
            <div className="metric">
              <span className="metric-label">24h Avg / p95</span>
              <span className="metric-value">
                {formatResponseTime(monitor.avgResponseTime24h)}
                {monitor.p95ResponseTime24h !== null && monitor.p95ResponseTime24h !== undefined
                  ? ` / ${monitor.p95ResponseTime24h}`
                  : ''}
              </span>
            </div>
            <div className="metric">
              <span className="metric-label">Last Checked</span>
              <span className="metric-value metric-time">
                {monitor.lastCheckedAt
                  ? formatRelativeTime(monitor.lastCheckedAt)
                  : 'Not checked yet'}
              </span>
            </div>
          </div>

          <HeartbeatStrip checks={monitor.recentChecks} />
        </>
      )}

      <div className="monitor-actions">
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => onCheckNow(monitor._id)}
          disabled={isBusy}
        >
          {isBusy ? 'Checking...' : 'Check Now'}
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => onTogglePause(monitor)}
          disabled={isBusy}
        >
          {monitor.isActive ? 'Pause' : 'Resume'}
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => {
            setConfirmingDelete(false);
            setEditing((prev) => !prev);
          }}
          disabled={isBusy}
        >
          Edit
        </button>

        {confirmingDelete ? (
          <div className="delete-confirm-inline">
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => onDelete(monitor._id)}
              disabled={isBusy}
            >
              Confirm delete
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setConfirmingDelete(false)}
              disabled={isBusy}
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="btn btn-danger-ghost btn-sm"
            onClick={() => setConfirmingDelete(true)}
            disabled={isBusy}
          >
            Delete
          </button>
        )}
      </div>
    </article>
  );
}
