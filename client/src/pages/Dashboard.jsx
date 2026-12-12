import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getErrorMessage } from '../api/axios';
import { useAuth } from '../context/AuthContext';
import AddMonitorForm from '../components/AddMonitorForm';
import HeadlineSentence from '../components/HeadlineSentence';
import MonitorCard from '../components/MonitorCard';

const STATUS_FILTERS = [
  { label: 'All', value: 'all' },
  { label: 'Up', value: 'up' },
  { label: 'Degraded', value: 'degraded' },
  { label: 'Down', value: 'down' },
  { label: 'Paused', value: 'paused' },
];

function getMonitorFilterStatus(monitor) {
  if (monitor.isActive === false) return 'paused';
  return monitor.lastStatus;
}

export default function Dashboard() {
  const { user } = useAuth();
  const [monitors, setMonitors] = useState([]);
  const [monitorSearch, setMonitorSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [copied, setCopied] = useState(false);

  const statusCounts = monitors.reduce(
    (counts, monitor) => {
      const status = getMonitorFilterStatus(monitor);
      if (Object.hasOwn(counts, status)) {
        counts[status] += 1;
      }
      return counts;
    },
    { all: monitors.length, up: 0, degraded: 0, down: 0, paused: 0 }
  );
  const normalizedSearch = monitorSearch.trim().toLowerCase();
  const filteredMonitors = monitors.filter((monitor) => {
    const matchesSearch =
      !normalizedSearch ||
      monitor.name.toLowerCase().includes(normalizedSearch) ||
      monitor.url.toLowerCase().includes(normalizedSearch);
    const matchesStatus =
      statusFilter === 'all' || getMonitorFilterStatus(monitor) === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const fetchMonitors = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
    }

    try {
      const res = await api.get('/monitors');
      setMonitors(res.data.monitors || []);
      setError('');
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load monitors'));
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchMonitors(false);
    const timer = setInterval(() => {
      fetchMonitors(true);
    }, 30000);
    return () => clearInterval(timer);
  }, [fetchMonitors]);

  async function handleAddMonitor(payload) {
    const res = await api.post('/monitors', payload);
    setMonitors((prev) => [res.data.monitor, ...prev]);
    setMonitorSearch('');
    setStatusFilter('all');
    setShowAddForm(false);
  }

  function clearMonitorFilters() {
    setMonitorSearch('');
    setStatusFilter('all');
  }

  async function handleTogglePause(monitor) {
    setBusyId(monitor._id);
    setError('');
    try {
      const res = await api.put(`/monitors/${monitor._id}`, {
        isActive: !monitor.isActive,
      });
      setMonitors((prev) => prev.map((m) => (m._id === monitor._id ? res.data.monitor : m)));
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to update monitor'));
    } finally {
      setBusyId(null);
    }
  }

  async function handleEditMonitor(id, payload) {
    setBusyId(id);
    setError('');
    try {
      const res = await api.put(`/monitors/${id}`, payload);
      setMonitors((prev) => prev.map((m) => (m._id === id ? res.data.monitor : m)));
      return true;
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to update monitor'));
      return false;
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteMonitor(id) {
    setBusyId(id);
    setError('');
    try {
      await api.delete(`/monitors/${id}`);
      setMonitors((prev) => prev.filter((m) => m._id !== id));
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to delete monitor'));
    } finally {
      setBusyId(null);
    }
  }

  async function handleCheckNow(id) {
    setBusyId(id);
    setError('');
    try {
      const res = await api.post(`/monitors/${id}/ping`);
      setMonitors((prev) => prev.map((m) => (m._id === id ? res.data.monitor : m)));
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to run check'));
    } finally {
      setBusyId(null);
    }
  }

  function handleCopyStatusUrl() {
    const fullUrl = `${window.location.origin}/status/${user.username}`;
    navigator.clipboard.writeText(fullUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="page">
      <div className="dashboard-toolbar">
        <HeadlineSentence monitors={loading ? [] : monitors} />

        <div className="toolbar-actions">
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => setShowAddForm((prev) => !prev)}
          >
            {showAddForm ? 'Close form' : 'Add a site to watch'}
          </button>
          <Link to={`/status/${user.username}`} className="btn btn-secondary btn-sm">
            Public Status
          </Link>
          <button type="button" onClick={handleCopyStatusUrl} className="btn btn-ghost btn-sm">
            {copied ? 'Copied link' : 'Share Status'}
          </button>
        </div>
      </div>

      {showAddForm && (
        <AddMonitorForm onAdd={handleAddMonitor} onCancel={() => setShowAddForm(false)} />
      )}

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="card empty-state">Loading your monitors...</div>
      ) : monitors.length === 0 ? (
        <div className="card empty-state">
          <h3>Nothing to watch yet. Add your first site.</h3>
          <p className="muted">
            PulseCheck will ping it every minute and chart its response time.
          </p>
          {!showAddForm && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setShowAddForm(true)}
            >
              Add a site to watch
            </button>
          )}
        </div>
      ) : (
        <>
          <section className="monitor-filters" aria-label="Filter monitors">
            <label className="monitor-search">
              <span className="monitor-search-label">Search</span>
              <input
                type="search"
                value={monitorSearch}
                onChange={(event) => setMonitorSearch(event.target.value)}
                placeholder="Search by name or URL"
                aria-label="Search monitors by name or URL"
              />
            </label>
            <div className="monitor-status-filters" aria-label="Filter by status">
              {STATUS_FILTERS.map(({ label, value }) => (
                <button
                  key={value}
                  type="button"
                  className={`monitor-filter-pill${statusFilter === value ? ' is-active' : ''}`}
                  aria-pressed={statusFilter === value}
                  onClick={() => setStatusFilter(value)}
                >
                  {label}
                  <span className="monitor-filter-count">{statusCounts[value]}</span>
                </button>
              ))}
            </div>
          </section>
          {filteredMonitors.length === 0 ? (
            <div className="card empty-state monitor-filter-empty" role="status">
              <p>No monitors match your filter.</p>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={clearMonitorFilters}
              >
                Clear filters
              </button>
            </div>
          ) : (
            <div className="monitors-grid">
              {filteredMonitors.map((monitor) => (
                <MonitorCard
                  key={monitor._id}
                  monitor={monitor}
                  onTogglePause={handleTogglePause}
                  onDelete={handleDeleteMonitor}
                  onEdit={handleEditMonitor}
                  onCheckNow={handleCheckNow}
                  busyId={busyId}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
