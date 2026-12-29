'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Plug, CheckCircle2, RefreshCw, ExternalLink,
  ShieldCheck, ArrowRight, FolderGit2, AlertCircle
} from 'lucide-react';

function IntegrationsContent() {
  const searchParams = useSearchParams();
  const installationSuccess = searchParams.get('setup_action') === 'install';
  const installationId = searchParams.get('installation_id');

  const [installations, setInstallations] = useState([]);
  const [loading, setLoading]             = useState(true);
  const [syncing, setSyncing]             = useState(false);

  useEffect(() => {
    fetchInstallations();
  }, []);

  const fetchInstallations = async () => {
    try {
      const res = await fetch('/api/github/installations');
      const data = await res.json();
      if (data.success) {
        setInstallations(data.installations || []);
      }
    } catch (err) {
      console.error('Error fetching installations:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleInstallApp = () => {
    const appSlug = process.env.NEXT_PUBLIC_GITHUB_APP_SLUG || 'compliance-checker';
    window.location.href = `https://github.com/apps/${appSlug}/installations/new`;
  };

  const handleSyncRepos = async (instId) => {
    setSyncing(true);
    try {
      const res = await fetch('/api/github/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ installationId: instId }),
      });
      const data = await res.json();
      if (data.success) {
        alert(`Synced ${data.projectsCreated || 0} repositories successfully.`);
        fetchInstallations();
      } else {
        alert('Failed to sync: ' + data.error);
      }
    } catch {
      alert('Error syncing repositories.');
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div style={{ maxWidth: 1240 }}>
      {/* Header */}
      <div className="page-header">
        <div className="page-header-left">
          <h1 className="page-title">Integrations</h1>
          <p className="page-subtitle">Configure GitHub App permissions and repository webhook synchronization.</p>
        </div>
      </div>

      {installationSuccess && (
        <div className="alert alert-success stagger-item" style={{ '--i': 0, marginBottom: 18 }}>
          <CheckCircle2 size={16} aria-hidden="true" />
          <div>
            <strong>GitHub App installed successfully!</strong>
            <p style={{ fontSize: '0.75rem', marginTop: 2 }}>
              Installation ID: {installationId}. Click &quot;Sync Repositories&quot; below to import your codebases.
            </p>
          </div>
        </div>
      )}

      {/* Webhook Status Card */}
      <div className="card card-sm stagger-item hover-lift" style={{ '--i': 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 28, height: 28, borderRadius: 'var(--radius-sm)',
            background: 'var(--success-muted)', color: 'var(--success)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <CheckCircle2 size={15} aria-hidden="true" />
          </div>
          <div>
            <p style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--text-bright)' }}>Webhook Listener Active</p>
            <p style={{ fontSize: '0.6875rem', color: 'var(--text-muted)' }}>Pull request evaluations trigger in real-time upon commits and PR opens.</p>
          </div>
        </div>
        <span className="badge badge-success" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span className="badge-dot pulse-dot" style={{ background: '#10b981', width: 6, height: 6 }} aria-hidden="true" />
          Operational
        </span>
      </div>

      {/* GitHub App Card */}
      <div className="card stagger-item hover-lift" style={{ '--i': 1, marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 14 }}>
          <div style={{ display: 'flex', gap: 12 }}>
            <div style={{
              width: 38, height: 38, borderRadius: 'var(--radius-md)',
              background: 'var(--bg-elevated)', border: '1px solid var(--border)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: 'var(--text-bright)', flexShrink: 0,
            }}>
              <FolderGit2 size={18} aria-hidden="true" />
            </div>
            <div>
              <h2 style={{ fontSize: '0.9375rem', fontWeight: 600, color: 'var(--text-bright)', marginBottom: 2 }}>
                GitHub App Integration
              </h2>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', maxWidth: 500, lineHeight: 1.5 }}>
                Authorizes CodeGuard to inspect pull requests, perform AST security evaluations, and submit automated fixes.
              </p>
            </div>
          </div>
          <button className="btn btn-primary btn-sm hover-lift" onClick={handleInstallApp}>
            <span>Install GitHub App</span>
            <ExternalLink size={12} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Active Installations List */}
      <div className="card stagger-item" style={{ '--i': 2, padding: 0, overflow: 'hidden', marginBottom: 20 }}>
        <div style={{ padding: '10px 16px', borderBottom: '1px solid var(--border)', background: 'var(--bg-surface)' }}>
          <h2 style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--text-bright)' }}>
            Active GitHub App Installations
          </h2>
        </div>

        {loading ? (
          <div style={{ padding: 28, textAlign: 'center' }}>
            <div className="spinner" aria-hidden="true" />
          </div>
        ) : installations.length === 0 ? (
          <div className="empty-state" style={{ padding: '36px 20px' }}>
            <div className="empty-state-icon">
              <Plug size={18} aria-hidden="true" />
            </div>
            <h3>No GitHub App installations found</h3>
            <p>Install the GitHub App to authorize access to your repositories.</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {installations.map((inst, i) => (
              <div
                key={inst.id}
                className="stagger-item"
                style={{
                  '--i': i,
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: '12px 16px',
                  borderBottom: i < installations.length - 1 ? '1px solid var(--border-subtle)' : 'none',
                  background: 'var(--bg-elevated)',
                }}
              >
                <div>
                  <p style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--text-bright)' }}>
                    {inst.account || `Installation #${inst.id}`}
                  </p>
                  <p style={{ fontSize: '0.6875rem', color: 'var(--text-muted)', marginTop: 2 }}>
                    {inst.repositoryCount || 0} repositories · Installed {inst.createdAt ? new Date(inst.createdAt).toLocaleDateString() : 'recently'}
                  </p>
                </div>
                <button
                  className="btn btn-secondary btn-sm hover-lift"
                  onClick={() => handleSyncRepos(inst.id)}
                  disabled={syncing}
                  style={{ height: 26, fontSize: '0.6875rem' }}
                >
                  <RefreshCw size={11} className={syncing ? 'animate-spin' : ''} aria-hidden="true" />
                  <span>{syncing ? 'Syncing…' : 'Sync Repositories'}</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function IntegrationsPage() {
  return (
    <Suspense fallback={
      <div style={{ maxWidth: 1240 }} className="transition-page">
        <div className="page-header">
          <div className="page-header-left" style={{ gap: 8 }}>
            <div className="skeleton" style={{ width: 160, height: 26 }} />
            <div className="skeleton" style={{ width: 320, height: 14 }} />
          </div>
        </div>
        <div className="skeleton" style={{ height: 60, marginBottom: 18 }} />
        <div className="skeleton" style={{ height: 120, marginBottom: 20 }} />
        <div className="skeleton" style={{ height: 160 }} />
      </div>
    }>
      <IntegrationsContent />
    </Suspense>
  );
}
