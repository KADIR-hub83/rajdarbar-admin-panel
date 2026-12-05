import { useCallback, useEffect, useState } from 'react';
import { API_ROOT } from '../api';

type HealthState = 'checking' | 'online' | 'offline';

export default function SystemHealth() {
  const [status, setStatus] = useState<HealthState>('checking');
  const [lastChecked, setLastChecked] = useState<Date | null>(null);
  const [responseTime, setResponseTime] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const checkHealth = useCallback(async () => {
    setBusy(true);
    setStatus('checking');
    setError('');

    const start = Date.now();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    try {
      // Public health check: deliberately does not send admin auth tokens.
      // API_ROOT includes /api/v1/admin; health is hosted at the server root.
      const healthUrl = API_ROOT
        ? `${new URL(API_ROOT).origin}/health`
        : '/health';

      const res = await fetch(healthUrl, {
        method: 'GET',
        signal: controller.signal,
        cache: 'no-store',
      });

      const data = await res.json().catch(() => null);

      if (!res.ok || data?.status !== 'ok') {
        throw new Error(
          data?.status === 'db_unavailable'
            ? 'Backend is reachable, but MongoDB is unavailable.'
            : `Health check returned HTTP ${res.status}.`
        );
      }

      setResponseTime(Date.now() - start);
      setLastChecked(new Date());
      setStatus('online');
    } catch (e: any) {
      setResponseTime(Date.now() - start);
      setLastChecked(new Date());
      setStatus('offline');
      setError(
        e?.name === 'AbortError'
          ? 'Health check timed out after 10 seconds.'
          : e?.message || 'Health endpoint unavailable.'
      );
    } finally {
      clearTimeout(timeout);
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    void checkHealth();
  }, [checkHealth]);

  return (
    <div className="sys-health-page">
      <div className="sys-health-header">
        <div>
          <h1>System Health</h1>
          <p>Monitor RajDarbar admin and backend API connectivity.</p>
        </div>
        <button
          className="sys-health-refresh"
          onClick={() => void checkHealth()}
          disabled={busy}
        >
          {busy ? 'Checking...' : '↻ Check Again'}
        </button>
      </div>

      <section className="sys-health-card">
        <div className="sys-health-card-head">
          <div>
            <h2>Backend API</h2>
            <p>Connection to the RajDarbar backend health endpoint</p>
          </div>

          <span className={`sys-health-badge ${status}`}>
            <span className="sys-health-dot" />
            {status === 'checking'
              ? 'Checking'
              : status === 'online'
                ? 'Online'
                : 'Offline'}
          </span>
        </div>

        <div className="sys-health-stats">
          <div className="sys-health-stat">
            <small>Connection</small>
            <strong>
              {status === 'online'
                ? 'Connected'
                : status === 'offline'
                  ? 'Unavailable'
                  : 'Checking...'}
            </strong>
          </div>

          <div className="sys-health-stat">
            <small>Response time</small>
            <strong>{responseTime !== null ? `${responseTime} ms` : '—'}</strong>
          </div>

          <div className="sys-health-stat">
            <small>Last checked</small>
            <strong>{lastChecked ? lastChecked.toLocaleString() : 'Not checked'}</strong>
          </div>
        </div>

        {error && (
          <div className="sys-health-error">
            <strong>Connection check failed</strong>
            <p>{error}</p>
            <small>
              This checks backend HTTP availability and the MongoDB status reported
              by the health endpoint. Admin authentication is not used for this check.
            </small>
          </div>
        )}
      </section>

      <section className="sys-health-card">
        <h2>Monitoring Information</h2>
        <div className="sys-health-info">
          <div>
            <span>Monitor type</span>
            <strong>Backend connectivity</strong>
          </div>
          <div>
            <span>Endpoint</span>
            <strong>/health</strong>
          </div>
          <div>
            <span>Data collection</span>
            <strong>Connection status only</strong>
          </div>
          <div>
            <span>Automatic polling</span>
            <strong>Disabled</strong>
          </div>
        </div>
        <p className="sys-health-note">
          Checks backend connectivity only. No external website content is collected or processed.
        </p>
      </section>
    </div>
  );
}
