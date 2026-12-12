import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import api from '../api/axios';
import StatusDot from '../components/StatusDot';
import HeartbeatStrip from '../components/HeartbeatStrip';
import { formatUptime } from '../utils/format';

export default function StatusPage() {
  const { username } = useParams();
  const [ownerUsername, setOwnerUsername] = useState(username);
  const [monitors, setMonitors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState('');

  const fetchStatus = useCallback(
    async (silent = false) => {
      if (!silent) {
        setLoading(true);
      }

      try {
        const res = await api.get(`/status/${username}`);
        setOwnerUsername(res.data.username || username);
        setMonitors(res.data.monitors || []);
        setNotFound(false);
        setError('');
      } catch (err) {
        if (err?.response?.status === 404) {
          setNotFound(true);
          setError('');
        } else {
          setError(err?.response?.data?.message || 'Unable to load status page right now.');
        }
      } finally {
        if (!silent) {
          setLoading(false);
        }
      }
    },
    [username]
  );

  useEffect(() => {
    fetchStatus(false);
    const timer = setInterval(() => {
      fetchStatus(true);
    }, 60000);
    return () => clearInterval(timer);
  }, [fetchStatus]);

  if (loading) {
    return (
      <div className="status-page">
        <div className="card empty-state">Loading status page...</div>
        <footer className="status-footer">Powered by PulseCheck</footer>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="status-page">
        <div className="card empty-state">
          <h1 className="headline-serif">We couldn&apos;t find that page</h1>
          <p className="muted">No public status page exists for @{username}.</p>
        </div>
        <footer className="status-footer">Powered by PulseCheck</footer>
      </div>
    );
  }

  if (error) {
    return (
      <div className="status-page">
        <div className="alert alert-error">{error}</div>
        <footer className="status-footer">Powered by PulseCheck</footer>
      </div>
    );
  }

  const anyDown = monitors.some((monitor) => monitor.lastStatus === 'down');
  const headline = anyDown
    ? 'Some systems are having trouble.'
    : 'All systems are breathing.';

  return (
    <div className="status-page">
      <header className="status-page-header">
        <h1 className="headline-serif">{headline}</h1>
        <p className="status-page-subtitle">{ownerUsername}&apos;s sites</p>
      </header>

      {monitors.length === 0 ? (
        <div className="card empty-state">
          <p className="muted">No monitors published yet.</p>
        </div>
      ) : (
        <div className="status-list">
          {monitors.map((monitor, idx) => {
            const isDown = monitor.lastStatus === 'down';
            const isUp = monitor.lastStatus === 'up';
            const isDegraded = monitor.lastStatus === 'degraded';
            const statusText = isUp
              ? 'Up'
              : isDegraded
                ? 'Degraded'
                : isDown
                  ? 'Down'
                  : 'Pending';
            const dotStatus = isUp ? 'up' : isDown ? 'down' : isDegraded ? 'degraded' : 'pending';

            return (
              <section key={`${monitor.name}-${idx}`} className="card status-row">
                <div className="status-row-top">
                  <h2 className="status-row-name">{monitor.name}</h2>
                  <div className="status-row-right">
                    <span className="status-uptime">{formatUptime(monitor.uptime24h)} (24h)</span>
                    <span
                      className={`status-inline-indicator ${
                        isUp ? 'text-up' : isDown ? 'text-down' : 'muted'
                      }`}
                    >
                      <StatusDot status={dotStatus} lastCheckedAt={monitor.lastCheckedAt} />
                      {statusText}
                    </span>
                  </div>
                </div>

                <HeartbeatStrip checks={monitor.recentChecks} />
              </section>
            );
          })}
        </div>
      )}

      <footer className="status-footer">Powered by PulseCheck</footer>
    </div>
  );
}
