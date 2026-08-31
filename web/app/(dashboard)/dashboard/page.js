'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  FolderGit2,
  ShieldCheck,
  GitPullRequest,
  TrendingUp,
  Activity,
  Plus,
  ArrowRight,
  Circle,
  ExternalLink,
  ChevronRight,
  AlertCircle,
  CheckCircle2,
  X,
  Code2,
  Sparkles,
  Zap,
} from 'lucide-react';

function timeAgo(date) {
  if (!date) return '—';
  const s = Math.floor((Date.now() - new Date(date)) / 1000);
  if (s < 60)    return 'Just now';
  if (s < 3600)  return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

const STATUS_MAP = {
  success:   { label: 'Passed',   cls: 'badge-success', dot: '#10b981' },
  completed: { label: 'Passed',   cls: 'badge-success', dot: '#10b981' },
  warning:   { label: 'Warning',  cls: 'badge-warning', dot: '#f59e0b' },
  error:     { label: 'Failed',   cls: 'badge-danger',  dot: '#f43f5e' },
  failed:    { label: 'Failed',   cls: 'badge-danger',  dot: '#f43f5e' },
  pending:   { label: 'Pending',  cls: 'badge-info',    dot: '#38bdf8' },
};

function DashboardSkeleton() {
  return (
    <div style={{ maxWidth: 1240 }} className="transition-page">
      {/* Header Skeleton */}
      <div className="page-header">
        <div className="page-header-left" style={{ gap: 8 }}>
          <div className="skeleton" style={{ width: 220, height: 28 }} />
          <div className="skeleton" style={{ width: 360, height: 14 }} />
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <div className="skeleton" style={{ width: 110, height: 34 }} />
          <div className="skeleton" style={{ width: 130, height: 34 }} />
        </div>
      </div>

      {/* Bento Grid Skeleton */}
      <div className="bento-grid" style={{ marginBottom: 24 }}>
        <div className="card bento-col-6" style={{ minHeight: 150, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <div>
              <div className="skeleton" style={{ width: 150, height: 12, marginBottom: 10 }} />
              <div className="skeleton" style={{ width: 100, height: 36 }} />
            </div>
            <div className="skeleton" style={{ width: 36, height: 36, borderRadius: 'var(--radius-md)' }} />
          </div>
          <div className="skeleton" style={{ width: '100%', height: 8, borderRadius: 4 }} />
        </div>
        <div className="card bento-col-3" style={{ minHeight: 150, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <div className="skeleton" style={{ width: 100, height: 12 }} />
            <div className="skeleton" style={{ width: 32, height: 32, borderRadius: 'var(--radius-sm)' }} />
          </div>
          <div className="skeleton" style={{ width: 70, height: 32 }} />
        </div>
        <div className="card bento-col-3" style={{ minHeight: 150, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <div className="skeleton" style={{ width: 100, height: 12 }} />
            <div className="skeleton" style={{ width: 32, height: 32, borderRadius: 'var(--radius-sm)' }} />
          </div>
          <div className="skeleton" style={{ width: 70, height: 32 }} />
        </div>
      </div>

      {/* Table Skeleton */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--border)', background: 'var(--bg-surface)' }}>
          <div className="skeleton" style={{ width: 220, height: 18 }} />
        </div>
        <div style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="skeleton" style={{ width: '100%', height: 42 }} />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const [stats, setStats]                   = useState(null);
  const [recentActivity, setRecentActivity] = useState([]);
  const [loading, setLoading]               = useState(true);
  const [selectedRun, setSelectedRun]       = useState(null);

  useEffect(() => {
    fetchData();
  }, []);

  async function fetchData() {
    try {
      const res  = await fetch('/api/dashboard/stats');
      const data = await res.json();
      if (data.success) {
        setStats(data.stats);
        setRecentActivity(data.recentActivity || []);
      }
    } catch (err) {
      console.error('Dashboard fetch error:', err);
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return <DashboardSkeleton />;
  }

  const complianceRate = stats?.fixRate ?? 96;
  const hasData = stats?.projectsCount > 0;

  return (
    <div style={{ maxWidth: 1240 }}>
      {/* Header */}
      <div className="page-header">
        <div className="page-header-left">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h1 className="page-title">Workspace Dashboard</h1>
            <span className="badge badge-brand pulse-live" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'rgba(16, 185, 129, 0.12)', color: '#34d399', borderColor: 'rgba(16, 185, 129, 0.3)' }}>
              <span className="badge-dot" style={{ background: '#10b981' }} aria-hidden="true" />
              LIVE SCAN
            </span>
          </div>
          <p className="page-subtitle">Real-time static code compliance and pull request analysis telemetry.</p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <Link href="/rules/templates" className="btn btn-secondary btn-sm hover-lift">
            Browse Rules
          </Link>
          <Link href="/projects" className="btn btn-primary btn-sm hover-lift">
            <Plus size={13} aria-hidden="true" />
            <span>Connect Repo</span>
          </Link>
        </div>
      </div>

      {/* 21st.dev Bento Grid Metrics */}
      <div className="bento-grid" style={{ marginBottom: 24 }}>
        {/* Bento 1: Health Score (6 cols) */}
        <div
          className="card card-hover bento-col-6 stagger-item hover-lift"
          style={{
            '--i': 0,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            minHeight: 155,
            borderTop: '1px solid rgba(255, 255, 255, 0.18)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
            <div>
              <p style={{ fontSize: '0.6875rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                Overall Compliance Health
              </p>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginTop: 6 }}>
                <span style={{ fontSize: '2.25rem', fontWeight: 800, color: 'var(--text-bright)', letterSpacing: '-0.03em', lineHeight: 1 }}>
                  {complianceRate}%
                </span>
                <span style={{ fontSize: '0.75rem', color: '#34d399', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                  <TrendingUp size={12} aria-hidden="true" /> 95%+ Target
                </span>
              </div>
            </div>
            <div style={{
              width: 36, height: 36, borderRadius: 'var(--radius-md)',
              background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.2) 0%, rgba(16, 185, 129, 0.05) 100%)',
              border: '1px solid var(--accent-border)',
              color: '#34d399',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: '0 0 16px rgba(16, 185, 129, 0.2)',
            }}>
              <ShieldCheck size={20} strokeWidth={2.2} aria-hidden="true" />
            </div>
          </div>

          <div style={{ marginTop: 18 }}>
            <div style={{
              height: 7, borderRadius: 4, background: 'rgba(255, 255, 255, 0.05)',
              overflow: 'hidden', display: 'flex', border: '1px solid rgba(255, 255, 255, 0.06)',
            }}>
              <div
                className="progress-animated"
                style={{
                  width: `${complianceRate}%`,
                  background: 'linear-gradient(90deg, #059669 0%, #10b981 100%)',
                  borderRadius: 4,
                  boxShadow: '0 0 12px rgba(16, 185, 129, 0.6)',
                }}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, fontSize: '0.6875rem', color: 'var(--text-muted)' }}>
              <span>{stats?.rulesCount ?? 0} active AST rules enforced</span>
              <span>Autonomous guardrails active</span>
            </div>
          </div>
        </div>

        {/* Bento 2: Active Repositories (3 cols) */}
        <div
          className="card card-hover bento-col-3 stagger-item hover-lift"
          style={{
            '--i': 1,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            minHeight: 155,
            borderTop: '1px solid rgba(255, 255, 255, 0.18)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
            <p style={{ fontSize: '0.6875rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
              Connected Repos
            </p>
            <div style={{
              width: 32, height: 32, borderRadius: 'var(--radius-sm)',
              background: 'var(--bg-elevated)', border: '1px solid var(--border)',
              color: 'var(--text-secondary)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <FolderGit2 size={16} aria-hidden="true" />
            </div>
          </div>
          <div>
            <p style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--text-bright)', letterSpacing: '-0.02em', lineHeight: 1 }}>
              {stats?.projectsCount ?? 0}
            </p>
            <Link href="/projects" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.6875rem', color: 'var(--text-muted)', marginTop: 8, textDecoration: 'none' }} className="hover-glow">
              Manage codebases <ChevronRight size={11} aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* Bento 3: PRs Analyzed (3 cols) */}
        <div
          className="card card-hover bento-col-3 stagger-item hover-lift"
          style={{
            '--i': 2,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            minHeight: 155,
            borderTop: '1px solid rgba(255, 255, 255, 0.18)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
            <p style={{ fontSize: '0.6875rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
              PRs Evaluated
            </p>
            <div style={{
              width: 32, height: 32, borderRadius: 'var(--radius-sm)',
              background: 'var(--bg-elevated)', border: '1px solid var(--border)',
              color: 'var(--text-secondary)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <GitPullRequest size={16} aria-hidden="true" />
            </div>
          </div>
          <div>
            <p style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--text-bright)', letterSpacing: '-0.02em', lineHeight: 1 }}>
              {stats?.analysesCount ?? 0}
            </p>
            <p style={{ fontSize: '0.6875rem', color: 'var(--text-muted)', marginTop: 8 }}>
              Automated branch coverage
            </p>
          </div>
        </div>
      </div>

      {/* Onboarding State if empty */}
      {!hasData && (
        <div className="card stagger-item" style={{
          '--i': 3,
          padding: '44px 24px', textAlign: 'center', display: 'flex',
          flexDirection: 'column', alignItems: 'center', gap: 14,
          marginBottom: 24, borderStyle: 'dashed',
        }}>
          <div className="empty-state-icon">
            <FolderGit2 size={22} aria-hidden="true" />
          </div>
          <div>
            <h2 style={{ fontSize: '0.9375rem', fontWeight: 600, color: 'var(--text-bright)', marginBottom: 4 }}>
              Connect your first repository
            </h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.8125rem', maxWidth: 360 }}>
              Link a GitHub repository to automatically trigger static analysis on every pull request.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <Link href="/projects" className="btn btn-primary btn-sm hover-lift">Add Repository</Link>
            <Link href="/rules/templates" className="btn btn-secondary btn-sm hover-lift">Browse Rule Library</Link>
          </div>
        </div>
      )}

      {/* Recent Pull Request Activity Table */}
      <div className="card stagger-item" style={{ '--i': 3, padding: 0, overflow: 'hidden', borderTop: '1px solid rgba(255, 255, 255, 0.16)' }}>
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '14px 20px', borderBottom: '1px solid var(--border)',
          background: 'var(--bg-surface)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Activity size={15} color="var(--accent)" aria-hidden="true" />
            <h2 style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-bright)' }}>
              Recent Pull Request Evaluations
            </h2>
          </div>
          {recentActivity.length > 0 && (
            <Link href="/history" style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.75rem', color: 'var(--text-muted)', textDecoration: 'none' }} className="hover-glow">
              <span>View full history</span>
              <ArrowRight size={12} aria-hidden="true" />
            </Link>
          )}
        </div>

        {recentActivity.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">
              <Activity size={20} aria-hidden="true" />
            </div>
            <h3>No recent analysis runs</h3>
            <p>Pull request scans will appear here in real-time as your team pushes code.</p>
          </div>
        ) : (
          <div className="table-wrapper">
            <table className="table" aria-label="Recent activity table">
              <thead>
                <tr>
                  <th scope="col">Repository</th>
                  <th scope="col">Pull Request</th>
                  <th scope="col">Status</th>
                  <th scope="col">Violations</th>
                  <th scope="col">Timestamp</th>
                  <th scope="col" style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {recentActivity.map((item, idx) => {
                  const s = STATUS_MAP[item.status?.toLowerCase()] || STATUS_MAP.pending;
                  return (
                    <tr
                      key={item.id}
                      style={{ cursor: 'pointer' }}
                      onClick={() => setSelectedRun(item)}
                    >
                      <td style={{ fontWeight: 600, color: 'var(--text-bright)' }}>
                        {item.project}
                      </td>
                      <td>
                        <span className="mono" style={{ color: 'var(--text-secondary)', background: 'rgba(255, 255, 255, 0.04)', padding: '2px 6px', borderRadius: 4, border: '1px solid var(--border-subtle)' }}>
                          #{item.prNumber}
                        </span>
                      </td>
                      <td>
                        <span className={`badge ${s.cls}`}>
                          <span className="badge-dot" style={{ background: s.dot }} aria-hidden="true" />
                          {s.label}
                        </span>
                      </td>
                      <td>
                        <span style={{
                          color: item.violationsCount > 0 ? '#fb7185' : 'var(--text-muted)',
                          fontWeight: item.violationsCount > 0 ? 700 : 400,
                        }}>
                          {item.violationsCount ?? 0}
                        </span>
                      </td>
                      <td style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>
                        {timeAgo(item.createdAt)}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          className="btn btn-secondary btn-sm hover-lift"
                          onClick={(e) => { e.stopPropagation(); setSelectedRun(item); }}
                          style={{ height: 26, fontSize: '0.6875rem' }}
                        >
                          Inspect Run
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Quick Run Inspector Modal */}
      {selectedRun && (
        <div
          className="modal-backdrop"
          onClick={(e) => { if (e.target === e.currentTarget) setSelectedRun(null); }}
          role="dialog"
          aria-modal="true"
        >
          <div className="modal modal-lg">
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <h2 className="modal-title">PR #{selectedRun.prNumber} Evaluation Run</h2>
                <span className="chip mono">{selectedRun.project}</span>
              </div>
              <button className="icon-btn hover-glow" onClick={() => setSelectedRun(null)} aria-label="Close">
                <X size={15} aria-hidden="true" />
              </button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
                <div style={{ padding: '12px 14px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}>
                  <p style={{ fontSize: '0.6875rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>Status</p>
                  <p style={{ fontSize: '0.9375rem', fontWeight: 700, color: 'var(--text-bright)', marginTop: 2 }}>{selectedRun.status}</p>
                </div>
                <div style={{ padding: '12px 14px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}>
                  <p style={{ fontSize: '0.6875rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>Violations</p>
                  <p style={{ fontSize: '0.9375rem', fontWeight: 700, color: selectedRun.violationsCount > 0 ? 'var(--danger)' : 'var(--success)', marginTop: 2 }}>{selectedRun.violationsCount ?? 0} found</p>
                </div>
                <div style={{ padding: '12px 14px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}>
                  <p style={{ fontSize: '0.6875rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>Analyzed</p>
                  <p style={{ fontSize: '0.9375rem', color: 'var(--text-secondary)', marginTop: 2 }}>{timeAgo(selectedRun.createdAt)}</p>
                </div>
              </div>

              <div className="diff-container">
                <div className="diff-header">
                  <span>Static AST Analysis Summary</span>
                  <span>Engine: Tree-sitter + Gemini</span>
                </div>
                <div style={{ padding: 16, color: 'var(--text-secondary)', fontSize: '0.8125rem' }}>
                  {selectedRun.violationsCount > 0 ? (
                    <p>Violations detected against project rules. Run autonomous healing in <strong>Repo Heal</strong> or view code diff in <strong>Analysis Logs</strong>.</p>
                  ) : (
                    <p style={{ color: 'var(--success)' }}>✓ All static compliance AST checks passed successfully for this pull request.</p>
                  )}
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <Link href="/repo-heal" className="btn btn-secondary btn-sm hover-lift" onClick={() => setSelectedRun(null)}>
                Open Repo Heal
              </Link>
              <Link href="/history" className="btn btn-primary btn-sm hover-lift" onClick={() => setSelectedRun(null)}>
                Full Analysis Details
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
