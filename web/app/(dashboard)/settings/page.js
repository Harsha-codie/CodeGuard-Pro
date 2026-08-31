'use client';

import { useState, useEffect } from 'react';
import {
  Settings, Building2, ShieldAlert, Sliders,
  Bell, AlertTriangle, Check, Trash2, KeyRound
} from 'lucide-react';

const defaultSettings = {
  orgName: '',
  defaultSeverity: 'WARNING',
  autoCreateJira: false,
  jiraProject: '',
  jiraApiUrl: '',
  jiraEmail: '',
  notifyOnSuccess: false,
  notifyOnFailure: true,
  slackWebhook: '',
  openaiApiKey: '',
};

export default function SettingsPage() {
  const [settings, setSettings] = useState(defaultSettings);
  const [saving, setSaving]     = useState(false);
  const [saved, setSaved]       = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem('complianceSettings');
    if (stored) {
      try {
        setSettings({ ...defaultSettings, ...JSON.parse(stored) });
      } catch (e) {
        console.error('Error loading settings:', e);
      }
    }
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setSaved(false);
    try {
      localStorage.setItem('complianceSettings', JSON.stringify(settings));
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch {
      alert('Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAllRules = async () => {
    if (!confirm('Are you sure you want to delete ALL compliance rules across all repositories?')) return;
    if (!confirm('Final confirmation: Permanently delete all rules?')) return;

    setDeleting(true);
    try {
      const res  = await fetch('/api/rules?deleteAll=true', { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        alert(`Deleted ${data.count || 0} rules successfully.`);
      } else {
        alert('Failed to delete rules: ' + data.error);
      }
    } catch {
      alert('Error deleting rules.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div style={{ maxWidth: 1240 }}>
      {/* Header */}
      <div className="page-header">
        <div className="page-header-left">
          <h1 className="page-title">Settings & Environment</h1>
          <p className="page-subtitle">Configure organization metadata, issue tracking sync, notifications, and rule defaults.</p>
        </div>
        <button
          className="btn btn-primary btn-sm hover-lift"
          onClick={handleSave}
          disabled={saving}
          style={{ display: 'flex', alignItems: 'center', gap: 5 }}
        >
          {saved ? <Check size={13} aria-hidden="true" style={{ animation: 'fadeInScale 200ms ease' }} /> : null}
          <span>{saving ? 'Saving…' : saved ? 'Saved' : 'Save Preferences'}</span>
        </button>
      </div>

      {/* Environment Config Info Card */}
      <div className="card card-sm stagger-item hover-lift" style={{ '--i': 0, display: 'flex', alignItems: 'flex-start', gap: 10, marginBottom: 20, background: 'var(--bg-elevated)' }}>
        <div style={{
          width: 28, height: 28, borderRadius: 'var(--radius-sm)',
          background: 'var(--bg-hover)', color: 'var(--text-secondary)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
        }}>
          <KeyRound size={15} aria-hidden="true" />
        </div>
        <div>
          <p style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--text-bright)' }}>Runtime Credentials</p>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 2 }}>
            Production keys and tokens are loaded directly from the server environment:
          </p>
          <div style={{ display: 'flex', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
            {['SLACK_WEBHOOK_URL', 'JIRA_HOST', 'GEMINI_API_KEY', 'GITHUB_APP_ID'].map(envVar => (
              <code key={envVar} className="chip chip-code" style={{ fontSize: '0.625rem' }}>{envVar}</code>
            ))}
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        {/* Organization Preferences */}
        <div className="card stagger-item hover-lift" style={{ '--i': 1, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Building2 size={15} color="var(--text-secondary)" aria-hidden="true" />
            <h2 style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-bright)' }}>Organization</h2>
          </div>

          <div className="form-group">
            <label htmlFor="org-name">Organization Name</label>
            <input
              id="org-name"
              className="input hover-glow"
              type="text"
              placeholder="e.g. Acme Engineering"
              value={settings.orgName}
              onChange={(e) => setSettings(p => ({ ...p, orgName: e.target.value }))}
            />
          </div>

          <div className="form-group">
            <label htmlFor="default-sev">Default Rule Severity</label>
            <select
              id="default-sev"
              className="select hover-glow"
              value={settings.defaultSeverity}
              onChange={(e) => setSettings(p => ({ ...p, defaultSeverity: e.target.value }))}
            >
              <option value="WARNING">Warning (Non-blocking)</option>
              <option value="CRITICAL">Critical (Blocks PR)</option>
            </select>
          </div>
        </div>

        {/* AI Configuration */}
        <div className="card stagger-item hover-lift" style={{ '--i': 2, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sliders size={15} color="var(--text-secondary)" aria-hidden="true" />
            <h2 style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-bright)' }}>AI Engine</h2>
          </div>

          <div className="form-group">
            <label htmlFor="openai-key">OpenAI API Key (Client Override)</label>
            <input
              id="openai-key"
              className="input hover-glow"
              type="password"
              placeholder="sk-..."
              value={settings.openaiApiKey}
              onChange={(e) => setSettings(p => ({ ...p, openaiApiKey: e.target.value }))}
            />
            <p style={{ fontSize: '0.6875rem', color: 'var(--text-muted)', marginTop: 4 }}>
              By default, AST queries are synthesized with server Gemini models.
            </p>
          </div>
        </div>

        {/* Jira Issue Tracker */}
        <div className="card stagger-item hover-lift" style={{ '--i': 3, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ShieldAlert size={15} color="var(--warning)" aria-hidden="true" />
            <h2 style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-bright)' }}>Jira Issue Sync</h2>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)' }}>
            <input
              type="checkbox"
              id="auto-jira"
              checked={settings.autoCreateJira}
              onChange={(e) => setSettings(p => ({ ...p, autoCreateJira: e.target.checked }))}
              style={{ width: 15, height: 15, cursor: 'pointer', accentColor: 'var(--accent)' }}
            />
            <label htmlFor="auto-jira" style={{ cursor: 'pointer', marginBottom: 0, color: 'var(--text-primary)', fontSize: '0.75rem' }}>
              Auto-create Jira tickets for CRITICAL violations
            </label>
          </div>

          <div className="form-group">
            <label htmlFor="jira-project">Jira Project Key</label>
            <input
              id="jira-project"
              className="input hover-glow"
              type="text"
              placeholder="e.g. SEC"
              value={settings.jiraProject}
              onChange={(e) => setSettings(p => ({ ...p, jiraProject: e.target.value }))}
              disabled={!settings.autoCreateJira}
            />
          </div>

          <div className="form-group">
            <label htmlFor="jira-url">Jira Instance URL</label>
            <input
              id="jira-url"
              className="input hover-glow"
              type="text"
              placeholder="https://company.atlassian.net"
              value={settings.jiraApiUrl}
              onChange={(e) => setSettings(p => ({ ...p, jiraApiUrl: e.target.value }))}
              disabled={!settings.autoCreateJira}
            />
          </div>
        </div>

        {/* Notifications */}
        <div className="card stagger-item hover-lift" style={{ '--i': 4, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Bell size={15} color="var(--success)" aria-hidden="true" />
            <h2 style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-bright)' }}>Notifications</h2>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input
                type="checkbox"
                id="notify-pass"
                checked={settings.notifyOnSuccess}
                onChange={(e) => setSettings(p => ({ ...p, notifyOnSuccess: e.target.checked }))}
                style={{ width: 15, height: 15, cursor: 'pointer', accentColor: 'var(--accent)' }}
              />
              <label htmlFor="notify-pass" style={{ cursor: 'pointer', marginBottom: 0, color: 'var(--text-secondary)', fontSize: '0.75rem' }}>
                Notify on clean passing PR evaluations
              </label>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input
                type="checkbox"
                id="notify-fail"
                checked={settings.notifyOnFailure}
                onChange={(e) => setSettings(p => ({ ...p, notifyOnFailure: e.target.checked }))}
                style={{ width: 15, height: 15, cursor: 'pointer', accentColor: 'var(--accent)' }}
              />
              <label htmlFor="notify-fail" style={{ cursor: 'pointer', marginBottom: 0, color: 'var(--text-secondary)', fontSize: '0.75rem' }}>
                Notify on failed checks or compliance violations
              </label>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="slack-url">Slack Webhook URL</label>
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                id="slack-url"
                className="input hover-glow"
                type="text"
                placeholder="https://hooks.slack.com/services/..."
                value={settings.slackWebhook}
                onChange={(e) => setSettings(p => ({ ...p, slackWebhook: e.target.value }))}
              />
              <button
                type="button"
                className="btn btn-secondary btn-sm hover-lift"
                onClick={async () => {
                  if (!settings.slackWebhook) {
                    alert('Please enter a Slack webhook URL first.');
                    return;
                  }
                  try {
                    const res = await fetch('/api/notifications/test', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ type: 'slack', destination: settings.slackWebhook }),
                    });
                    const data = await res.json();
                    alert(data.success ? 'Test notification sent!' : 'Failed to send: ' + data.error);
                  } catch {
                    alert('Error sending test webhook notification.');
                  }
                }}
              >
                Test
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Danger Zone */}
      <div className="card danger-pulse stagger-item" style={{ '--i': 5, marginTop: 20, borderColor: 'rgba(244, 63, 94, 0.3)' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 14 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
              <AlertTriangle size={15} color="var(--danger)" aria-hidden="true" />
              <h2 style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--danger)' }}>Danger Zone</h2>
            </div>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              Permanently wipe all compliance rules across all repositories. This action is irreversible.
            </p>
          </div>
          <button
            className="btn btn-danger btn-sm hover-lift"
            onClick={handleDeleteAllRules}
            disabled={deleting}
          >
            <Trash2 size={12} aria-hidden="true" />
            <span>{deleting ? 'Deleting…' : 'Delete All Rules'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
