
import { useCallback, useEffect, useState } from 'react';
import {
  Users,
  Link2,
  Settings,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { api } from '../api';
import './Referrals.css';

type ReferralSettings = {
  enabled: boolean;
  referrerRewardEnabled: boolean;
  inviteeRewardEnabled: boolean;
  referrerRewardPoints: number;
  inviteeRewardPoints: number;
  leaderboardBonusEnabled: boolean;
  leaderboardBonusPoints: number;
  agentEnabled: boolean;
  agentReferralThreshold: number;
  agentBonusPoints: number;
};

const defaults: ReferralSettings = {
  enabled: false,
  referrerRewardEnabled: false,
  inviteeRewardEnabled: false,
  referrerRewardPoints: 0,
  inviteeRewardPoints: 0,
  leaderboardBonusEnabled: false,
  leaderboardBonusPoints: 0,
  agentEnabled: false,
  agentReferralThreshold: 10,
  agentBonusPoints: 0,
};

type EventItem = {
  id: number;
  referrerId: number;
  referredUserId: number;
  referralCode: string;
  status: string;
  createdAt: string;
};

type AgentItem = {
  userId: number;
  verifiedReferrals: number;
  isAgent: boolean;
};

export default function Referrals() {
  const [settings, setSettings] = useState(defaults);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [agents, setAgents] = useState<AgentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState('all');

  const load = useCallback(async () => {
    setLoading(true);
    setMessage('');

    try {
      const [s, e, a] = await Promise.all([
        api.get('/referrals/settings'),
        api.get('/referrals/events', {
          page: 1,
          limit: 50,
          status: status === 'all' ? undefined : status,
        }),
        api.get('/referrals/agents'),
      ]);

      setSettings({ ...defaults, ...s.settings });
      setEvents(e.items ?? []);
      setAgents(a.agents ?? []);
    } catch (error: any) {
      setMessage(error?.message ?? 'Failed to load referral data');
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async () => {
    setSaving(true);
    setMessage('');

    try {
      const result = await api.patch('/referrals/settings', settings);
      setSettings({ ...defaults, ...result.settings });
      setMessage('Settings saved successfully');
      await load();
    } catch (error: any) {
      setMessage(error?.message ?? 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  const toggle = (key: keyof ReferralSettings) => {
    setSettings((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const numberField = (
    label: string,
    key: keyof ReferralSettings,
    min = 0,
  ) => (
    <label className="rd-field" key={key}>
      <span>{label}</span>
      <input
        type="number"
        min={min}
        value={Number(settings[key])}
        onChange={(e) =>
          setSettings((prev) => ({
            ...prev,
            [key]: Math.max(min, Number(e.target.value) || 0),
          }))
        }
      />
    </label>
  );

  const toggleField = (
    label: string,
    key: keyof ReferralSettings,
  ) => (
    <label className="rd-toggle" key={key}>
      <span>{label}</span>
      <input
        type="checkbox"
        checked={Boolean(settings[key])}
        onChange={() => toggle(key)}
      />
    </label>
  );

  const processReferral = async (
  eventId: number,
  action: 'verify' | 'reject',
) => {
  const confirmed = window.confirm(
    action === 'verify'
      ? 'Verify this referral and grant configured virtual points rewards?'
      : 'Reject this referral?',
  );

  if (!confirmed) return;

  setMessage('');

  try {
    await api.patch(`/referrals/events/${eventId}/${action}`, {});
    setMessage(
      action === 'verify'
        ? 'Referral verified and virtual points rewards processed.'
        : 'Referral rejected successfully.',
    );
    await load();
  } catch (error: any) {
    setMessage(error?.message ?? 'Failed to process referral');
  }
};


  const verifiedCount = events.filter(
    (event) => event.status === 'verified',
  ).length;

  return (
    <div className="rd-page">
      <div className="rd-page-header">
        <div>
          <h1>Referral & Agent Management</h1>
          <p>
            Manage referrals, virtual points rewards and agent eligibility.
          </p>
        </div>

        <button
          className="rd-button rd-button-secondary"
          onClick={() => void load()}
          disabled={loading}
        >
          <RefreshCw size={16} />
          {loading ? 'Loading...' : 'Refresh'}
        </button>
      </div>

      {message && (
        <div
          className={`rd-message ${
            message.includes('successfully') ? 'success' : 'error'
          }`}
        >
          {message}
        </div>
      )}

      <div className="rd-stats-grid">
        <div className="rd-card rd-stat-card">
          <div className="rd-stat-icon green">
            <Users size={20} />
          </div>
          <div>
            <p>Total referral records loaded</p>
            <h2>{events.length}</h2>
          </div>
        </div>

        <div className="rd-card rd-stat-card">
          <div className="rd-stat-icon blue">
            <ShieldCheck size={20} />
          </div>
          <div>
            <p>Verified records loaded</p>
            <h2>{verifiedCount}</h2>
          </div>
        </div>

        <div className="rd-card rd-stat-card">
          <div className="rd-stat-icon violet">
            <Users size={20} />
          </div>
          <div>
            <p>Agent-eligible accounts</p>
            <h2>{agents.filter((agent) => agent.isAgent).length}</h2>
          </div>
        </div>

        <div className="rd-card rd-stat-card">
          <div className="rd-stat-icon green">
            <Link2 size={20} />
          </div>
          <div>
            <p>Referral system</p>
            <h2 className={settings.enabled ? 'rd-enabled' : 'rd-disabled'}>
              {settings.enabled ? 'Enabled' : 'Disabled'}
            </h2>
          </div>
        </div>
      </div>

      <section className="rd-card rd-section">
        <div className="rd-section-heading">
          <Settings size={21} />
          <h2>Referral Settings</h2>
        </div>

        <div className="rd-settings-grid">
          {toggleField('Enable referral system', 'enabled')}
          {toggleField('Referrer reward enabled', 'referrerRewardEnabled')}
          {toggleField('Invitee reward enabled', 'inviteeRewardEnabled')}
          {toggleField('Leaderboard bonus enabled', 'leaderboardBonusEnabled')}
          {toggleField('Agent system enabled', 'agentEnabled')}

          {numberField('Referrer reward points', 'referrerRewardPoints')}
          {numberField('Invitee reward points', 'inviteeRewardPoints')}
          {numberField('Leaderboard bonus points', 'leaderboardBonusPoints')}
          {numberField('Agent referral threshold', 'agentReferralThreshold', 1)}
          {numberField('Agent bonus points', 'agentBonusPoints')}
        </div>

        <div className="rd-section-footer">
          <button
            className="rd-button rd-button-primary"
            onClick={() => void save()}
            disabled={saving || loading}
          >
            <Settings size={16} />
            {saving ? 'Saving...' : 'Save Settings'}
          </button>

        </div>
      </section>

      <section className="rd-card rd-section">
        <div className="rd-section-heading rd-table-heading">
          <h2>Referral Events</h2>

          <select
            className="rd-select"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="pending">Pending</option>
            <option value="verified">Verified</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>

        {loading ? (
          <p className="rd-loading">Loading referrals...</p>
        ) : (
          <div className="rd-table-wrap">
            <table className="rd-table">
              <thead>
                <tr>
                  <th>Referrer ID</th>
                  <th>Joined User ID</th>
                  <th>Referral Code</th>
                  <th>Status</th>
                  <th>Date</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {events.map((event) => (
                  <tr key={event.id}>
                    <td>{event.referrerId}</td>
                    <td>{event.referredUserId}</td>
                    <td>{event.referralCode}</td>
                    <td>
                      <span className={`rd-status ${event.status}`}>
                        {event.status}
                      </span>
                    </td>
                    <td>{new Date(event.createdAt).toLocaleString()}</td>
                    <td>
  {event.status === 'pending' ? (
    <div style={{ display: 'flex', gap: 8 }}>
      <button
        className="rd-button rd-button-primary"
        onClick={() => void processReferral(event.id, 'verify')}
      >
        Verify
      </button>

      <button
        className="rd-button rd-button-secondary"
        onClick={() => void processReferral(event.id, 'reject')}
      >
        Reject
      </button>
    </div>
  ) : (
    <span className={`rd-status ${event.status}`}>
      {event.status}
    </span>
  )}
</td>
                  </tr>
                ))}

                {events.length === 0 && (
                  <tr>
                    <td colSpan={5} className="rd-empty">
                      No referral records found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rd-card rd-section">
        <div className="rd-section-heading">
          <Users size={21} />
          <h2>Agent Accounts</h2>
        </div>

        <div className="rd-table-wrap">
          <table className="rd-table">
            <thead>
              <tr>
                <th>User ID</th>
                <th>Verified Referrals</th>
                <th>Agent Eligibility</th>
              </tr>
            </thead>
            <tbody>
              {agents.map((agent) => (
                <tr key={agent.userId}>
                  <td>{agent.userId}</td>
                  <td>{agent.verifiedReferrals}</td>
                  <td>
                    <span
                      className={`rd-status ${
                        agent.isAgent ? 'verified' : 'pending'
                      }`}
                    >
                      {agent.isAgent ? 'Eligible' : 'Not eligible'}
                    </span>
                  </td>
                </tr>
              ))}

              {agents.length === 0 && (
                <tr>
                  <td colSpan={3} className="rd-empty">
                    No agent accounts found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
