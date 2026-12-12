import { useState } from 'react';
import { getErrorMessage } from '../api/axios';

export default function AddMonitorForm({ onAdd, onCancel }) {
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [slowThresholdMs, setSlowThresholdMs] = useState('1000');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    const trimmedName = name.trim();
    const trimmedUrl = url.trim();
    if (!trimmedName || !trimmedUrl) {
      setError('Please enter both a monitor name and URL.');
      return;
    }

    try {
      const parsed = new URL(trimmedUrl);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        setError('URL must start with http:// or https://');
        return;
      }
    } catch {
      setError('Please enter a valid URL (e.g., https://example.com)');
      return;
    }

    const threshold = Number(slowThresholdMs);
    if (!Number.isFinite(threshold) || threshold < 100 || threshold > 30000) {
      setError('Slow threshold must be between 100 and 30000 ms.');
      return;
    }

    setSubmitting(true);
    try {
      await onAdd({
        name: trimmedName,
        url: trimmedUrl,
        slowThresholdMs: Math.round(threshold),
      });
      setName('');
      setUrl('');
      setSlowThresholdMs('1000');
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to create monitor'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="card add-monitor-form" onSubmit={handleSubmit} noValidate>
      <div className="form-header">
        <h2>Add a site to watch</h2>
        <span className="muted">Checked automatically every 1 minute</span>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="form-row">
        <div className="field">
          <label htmlFor="monitor-name">Service Name</label>
          <input
            id="monitor-name"
            type="text"
            placeholder="My Render API"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={100}
            required
          />
        </div>

        <div className="field field-grow">
          <label htmlFor="monitor-url">Target URL</label>
          <input
            id="monitor-url"
            type="url"
            placeholder="https://my-app.onrender.com/health"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            required
          />
        </div>

        <div className="field field-threshold">
          <label htmlFor="monitor-threshold">Slow Threshold (ms)</label>
          <input
            id="monitor-threshold"
            type="number"
            min={100}
            max={30000}
            step={100}
            value={slowThresholdMs}
            onChange={(e) => setSlowThresholdMs(e.target.value)}
            required
          />
        </div>

        <div className="field-action">
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Adding...' : 'Start Watching'}
          </button>
          {onCancel && (
            <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={submitting}>
              Cancel
            </button>
          )}
        </div>
      </div>
    </form>
  );
}
