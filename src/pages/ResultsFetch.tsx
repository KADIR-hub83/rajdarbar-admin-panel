import { useEffect, useState } from 'react';
import { api } from '../api';

type Item = {
  gameId: number;
  gameName: string;
  min: number;
  max: number;
  enabled: boolean;
  url: string;
  jsonPath: string;
  lastFetchAt: string | null;
  lastStatus: string;
  lastError: string | null;
  lastValue: number | null;
};

type Log = {
  id: number;
  status: string;
  value: number | null;
  error: string | null;
  createdAt: string;
};

export default function ResultsFetch() {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const [historyGame, setHistoryGame] = useState<number | null>(null);
  const [history, setHistory] = useState<Log[]>([]);
  const [saving, setSaving] = useState<number | null>(null);

  async function load() {
    setLoading(true);
    try {
      const data = await api.get('/results-fetch');
      setItems(data.items || []);
    } catch (e: any) {
      setMessage(e?.message || 'Failed to load result sources');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  function update(id: number, field: keyof Item, value: any) {
    setItems(prev => prev.map(x => x.gameId === id ? { ...x, [field]: value } : x));
  }

  async function save(item: Item) {
    setSaving(item.gameId);
    setMessage('');
    try {
      await api.patch(`/results-fetch/${item.gameId}`, {
        enabled: item.enabled,
        url: item.url.trim(),
        jsonPath: item.jsonPath.trim(),
      });
      setMessage(`${item.gameName}: configuration saved.`);
      await load();
    } catch (e: any) {
      setMessage(e?.message || 'Configuration save failed');
    } finally {
      setSaving(null);
    }
  }

  async function fetchNow(item: Item) {
    setBusy(item.gameId);
    setMessage('');
    try {
      const result = await api.post(`/results-fetch/${item.gameId}/fetch`, {});
      setMessage(`${item.gameName}: fetched result ${result.value} successfully.`);
      await load();
    } catch (e: any) {
      setMessage(e?.message || 'Fetch failed. Check source and JSON path.');
      await load();
    } finally {
      setBusy(null);
    }
  }

  async function showHistory(item: Item) {
    setHistoryGame(item.gameId);
    try {
      const result = await api.get(`/results-fetch/${item.gameId}/history`);
      setHistory(result.items || []);
    } catch (e: any) {
      setHistory([]);
      setMessage(e?.message || 'Could not load history');
    }
  }

  if (loading) return <div className="rf-loading">Loading result-fetch configuration...</div>;

  return (
    <div className="rf-page">
      <div className="rf-header">
        <div>
          <h1>Automatic Result Fetch</h1>
          <p>Configure external result sources for each game. Fetch Now tests the source and stores the result without settling a round.</p>
        </div>
        <button className="rf-btn rf-secondary" onClick={load}>Refresh</button>
      </div>

      {message && <div className="rf-message">{message}</div>}

      {items.length === 0 && <div className="rf-empty">No games found.</div>}

      {items.map(item => (
        <section className="rf-card" key={item.gameId}>
          <div className="rf-card-head">
            <div>
              <h2>{item.gameName}</h2>
              <div className="rf-muted">Game ID: {item.gameId} · Allowed result: {item.min}–{item.max}</div>
            </div>
            <span className={`rf-status ${item.lastStatus === 'success' ? 'success' : item.lastStatus === 'failed' ? 'failed' : 'pending'}`}>
              {item.lastStatus || 'pending'}
            </span>
          </div>

          <div className="rf-toggle-row">
            <label className="rf-toggle">
              <input
                type="checkbox"
                checked={item.enabled}
                onChange={e => update(item.gameId, 'enabled', e.target.checked)}
              />
              <span className="rf-toggle-track" />
            </label>
            <div>
              <strong>Automatic Fetch</strong>
              <div className="rf-muted">{item.enabled ? 'Enabled' : 'Disabled'}</div>
            </div>
          </div>

          <div className="rf-fields">
            <label>
              <span>External Result API URL (HTTPS)</span>
              <input
                type="url"
                placeholder="https://api.example.com/results"
                value={item.url}
                onChange={e => update(item.gameId, 'url', e.target.value)}
              />
            </label>

            <label>
              <span>JSON Extraction Path</span>
              <input
                type="text"
                placeholder="data.result"
                value={item.jsonPath}
                onChange={e => update(item.gameId, 'jsonPath', e.target.value)}
              />
              <small>Example: data.result or result</small>
            </label>
          </div>

          <div className="rf-info-grid">
            <div>
              <small>Last fetch</small>
              <strong>{item.lastFetchAt ? new Date(item.lastFetchAt).toLocaleString() : 'Never'}</strong>
            </div>
            <div>
              <small>Fetched result</small>
              <strong>{item.lastValue ?? '—'}</strong>
            </div>
            <div>
              <small>Fetch status</small>
              <strong>{item.lastStatus || 'Pending'}</strong>
            </div>
          </div>

          {item.lastError && <div className="rf-error">{item.lastError}</div>}

          <div className="rf-actions">
            <button className="rf-btn rf-primary" disabled={saving === item.gameId} onClick={() => save(item)}>
              {saving === item.gameId ? 'Saving...' : 'Save Configuration'}
            </button>
            <button className="rf-btn rf-secondary" disabled={busy === item.gameId || !item.url} onClick={() => fetchNow(item)}>
              {busy === item.gameId ? 'Fetching...' : 'Fetch Now'}
            </button>
            <button className="rf-btn rf-secondary" onClick={() => showHistory(item)}>
              History
            </button>
          </div>

          {historyGame === item.gameId && (
            <div className="rf-history">
              <div className="rf-history-head">
                <h3>Fetch History — {item.gameName}</h3>
                <button className="rf-close" onClick={() => setHistoryGame(null)}>Close</button>
              </div>
              {history.length === 0 ? <p className="rf-muted">No history available.</p> : (
                <div className="rf-history-list">
                  {history.map(log => (
                    <div className="rf-history-row" key={log.id}>
                      <div>
                        <strong>{log.status === 'success' ? `Result: ${log.value}` : 'Fetch failed'}</strong>
                        {log.error && <div className="rf-error">{log.error}</div>}
                      </div>
                      <span>{new Date(log.createdAt).toLocaleString()}</span>
                      <span className={`rf-status ${log.status}`}>{log.status}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
