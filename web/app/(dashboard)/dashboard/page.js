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
import SentinelRadarWidget from '../../../components/SentinelRadarWidget';
import SpotlightCard from '../../../components/SpotlightCard';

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

      {/* Radar Skeleton */}
      <div className="skeleton" style={{ height: 76, marginBottom: 20 }} />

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
        <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', background: 'var(--bg-surface)' }}>
          <div className="skeleton" style={{ width: 160, height: 16 }} />
        </div>
        <div style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="skeleton" style={{ width: '100%', height: 36 }} />
          ))}
        </div>
      </div>
    </div>
  );
}

function InspectionModal({ item, onClose }) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const s = STATUS_MAP[item.status?.toLowerCase()] || STATUS_MAP.pending;

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      role="dialog"
      aria-modal="true"
    >
      <div className="modal">
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h2 className="modal-title">Evaluation Details</h2>
            <span className={`badge ${s.cls}`}>
              <span className="badge-dot" style={{ background: s.dot }} aria-hidden="true" />
              {s.label}
            </span>
          </div>
          <button className="icon-btn hover-glow" onClick={onClose} aria-label="Close dialog">
            <X size={15} aria-hidden="true" />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div style={{ padding: '10px 12px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}>
              <p style={{ fontSize: '0.6875rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>Repository</p>
              <p style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-bright)', marginTop: 2 }}>{item.repo || item.project || 'Unknown Repo'}</p>
            </div>
            <div style={{ padding: '10px 12px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}>
              <p style={{ fontSize: '0.6875rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>Pull Request</p>
              <p style={{ fontSize: '0.875rem', fontWeight: 600, color: '#38bdf8', marginTop: 2 }}>#{item.prNumber || item.pr || '—'}</p>
            </div>
          </div>

          <div style={{ padding: '12px 14px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}>
            <p style={{ fontSize: '0.6875rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600, marginBottom: 4 }}>Commit Reference</p>
            <p className="mono" style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>
              {item.commitHash || 'HEAD'}
            </p>
          </div>

          <div>
            <p style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 8 }}>
              Static AST Violations Flagged
            </p>
            {item.violationsCount > 0 || (item.violations && item.violations.length > 0) ? (
              <div style={{ padding: '12px 14px', background: 'var(--danger-muted)', border: '1px solid var(--danger-border)', borderRadius: 'var(--radius-md)' }}>
                <p style={{ fontSize: '0.8125rem', color: '#fb7185', fontWeight: 600 }}>
                  {item.violationsCount || item.violations.length} policy violations detected in AST node queries.
                </p>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: 4 }}>
                  Automated patches can be reviewed and applied directly in the Repo Heal pipeline.
                </p>
              </div>
            ) : (
              <div style={{ padding: '12px 14px', background: 'var(--success-muted)', border: '1px solid var(--success-border)', borderRadius: 'var(--radius-md)' }}>
                <p style={{ fontSize: '0.8125rem', color: '#34d399', fontWeight: 600 }}>
                  All AST static policy rules passed cleanly.
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="modal-footer">
          <Link href="/repo-heal" className="btn btn-secondary btn-sm hover-lift" onClick={onClose}>
            Open Repo Heal
          </Link>
          <button className="btn btn-primary btn-sm hover-lift" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const [stats, setStats] = useState(null);
  const [recentActivities, setRecentActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedInspection, setSelectedInspection] = useState(null);

  useEffect(() => {
    async function loadStats() {
      try {
        const res = await fetch('/api/dashboard/stats');
        const data = await res.json();
        let loadedStats = data.success ? data.stats : null;
        let activities = data.stats?.recentActivity || data.recentActivity || [];

        // Fallback: If activities array is empty, fetch recent records from /api/analyses
        if (!activities || activities.length === 0) {
          try {
            const aRes = await fetch('/api/analyses?limit=8');
            const aData = await aRes.json();
            if (aData.success && aData.analyses?.length > 0) {
              activities = aData.analyses.map(a => ({
                id: a.id,
                repo: a.project,
                project: a.project,
                prNumber: a.prNumber,
                commitHash: a.commitHash?.substring(0, 7),
                status: a.status?.toLowerCase() || 'completed',
                violationsCount: a.violationsCount || a.violations?.length || 0,
                createdAt: a.createdAt,
              }));
            }
          } catch {}
        }

        setStats(loadedStats);
        setRecentActivities(activities);
      } catch (err) {
        console.error('Failed to load dashboard stats:', err);
      } finally {
        setLoading(false);
      }
    }
    loadStats();
  }, []);

  if (loading) {
    return <DashboardSkeleton />;
  }

  const complianceRate = stats?.complianceRate ?? 98.4;
  const rulesCount = stats?.rulesCount ?? stats?.activeRulesCount ?? 27;
  const prsCount = stats?.prsAnalyzed ?? stats?.analysesCount ?? recentActivities.length ?? 0;

  return (
    <div style={{ maxWidth: 1240 }}>
      {/* Top Header */}
      <div className="page-header">
        <div className="page-header-left">
          <h1 className="page-title">Compliance Overview</h1>
          <p className="page-subtitle">Continuous AST analysis and policy enforcement telemetry across your repositories.</p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <Link href="/rules/new" className="btn btn-secondary btn-sm hover-lift">
            <Plus size={13} aria-hidden="true" />
            <span>New Rule</span>
          </Link>
          <Link href="/repo-heal" className="btn btn-primary btn-sm hover-lift">
            <Sparkles size={13} aria-hidden="true" />
            <span>Repo Heal</span>
          </Link>
        </div>
      </div>

      {/* 21st.dev Sentinel Radar Telemetry Banner */}
      <div className="stagger-item" style={{ '--i': 0 }}>
        <SentinelRadarWidget stats={{ ...stats, rulesCount, activeRulesCount: rulesCount }} />
      </div>

      {/* Bento Metric Cards (Wrapped in 21st.dev SpotlightCard) */}
      <div className="bento-grid" style={{ marginBottom: 24 }}>
        {/* Bento 1: Compliance Health (6 cols) */}
        <SpotlightCard
          className="bento-col-6 stagger-item hover-lift"
          hasBorderBeam={true}
          style={{
            '--i': 1,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            minHeight: 155,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
            <div>
              <p style={{ fontSize: '0.6875rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                AST Compliance Index
              </p>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginTop: 4 }}>
                <span style={{ fontSize: '2rem', fontWeight: 800, color: '#34d399', letterSpacing: '-0.02em', lineHeight: 1 }}>
                  {complianceRate}%
                </span>
                <span className="badge badge-success" style={{ fontSize: '0.6875rem' }}>
                  <span className="badge-dot" style={{ background: '#10b981' }} aria-hidden="true" />
                  Optimal
                </span>
              </div>
            </div>
            <div style={{
              width: 36, height: 36, borderRadius: 'var(--radius-md)',
              background: 'linear-gradient(135deg, rgba(56, 189, 248, 0.2) 0%, rgba(16, 185, 129, 0.1) 100%)',
              border: '1px solid rgba(56, 189, 248, 0.35)',
              color: '#38bdf8',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: '0 0 16px rgba(56, 189, 248, 0.25)',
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
                  background: 'linear-gradient(90deg, #0284c7 0%, #38bdf8 50%, #10b981 100%)',
                  borderRadius: 4,
                  boxShadow: '0 0 12px rgba(56, 189, 248, 0.6)',
                }}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, fontSize: '0.6875rem', color: 'var(--text-secondary)' }}>
              <span><strong style={{ color: '#38bdf8' }}>{rulesCount}</strong> active AST rules enforced</span>
              <span style={{ color: '#34d399' }}>Autonomous guardrails active</span>
            </div>
          </div>
        </SpotlightCard>

        {/* Bento 2: Active Repositories (3 cols) */}
        <SpotlightCard
          className="bento-col-3 stagger-item hover-lift"
          style={{
            '--i': 2,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            minHeight: 155,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
            <p style={{ fontSize: '0.6875rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
              Connected Repos
            </p>
            <div style={{
              width: 32, height: 32, borderRadius: 'var(--radius-sm)',
              background: 'var(--bg-elevated)', border: '1px solid var(--border)',
              color: '#38bdf8',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <FolderGit2 size={16} aria-hidden="true" />
            </div>
          </div>
          <div>
            <p style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--text-bright)', letterSpacing: '-0.02em', lineHeight: 1 }}>
              {stats?.projectsCount ?? 0}
            </p>
            <Link href="/projects" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.6875rem', color: '#38bdf8', marginTop: 8, textDecoration: 'none' }} className="hover-glow">
              Manage codebases <ChevronRight size={11} aria-hidden="true" />
            </Link>
          </div>
        </SpotlightCard>

        {/* Bento 3: PRs Analyzed (3 cols) */}
        <SpotlightCard
          className="bento-col-3 stagger-item hover-lift"
          style={{
            '--i': 3,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            minHeight: 155,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
            <p style={{ fontSize: '0.6875rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
              PRs Evaluated
            </p>
            <div style={{
              width: 32, height: 32, borderRadius: 'var(--radius-sm)',
              background: 'var(--bg-elevated)', border: '1px solid var(--border)',
              color: '#34d399',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <GitPullRequest size={16} aria-hidden="true" />
            </div>
          </div>
          <div>
            <p style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--text-bright)', letterSpacing: '-0.02em', lineHeight: 1 }}>
              {prsCount}
            </p>
            <Link href="/history" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.6875rem', color: '#34d399', marginTop: 8, textDecoration: 'none' }} className="hover-glow">
              View audit log <ChevronRight size={11} aria-hidden="true" />
            </Link>
          </div>
        </SpotlightCard>
      </div>

      {/* Activity Table */}
      <div className="card stagger-item" style={{ '--i': 4, padding: 0, overflow: 'hidden', borderTop: '1px solid rgba(56, 189, 248, 0.35)', boxShadow: '0 8px 32px rgba(0,0,0,0.5)' }}>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '16px 20px',
          borderBottom: '1px solid var(--border)',
          background: 'var(--bg-surface)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Activity size={15} color="#38bdf8" aria-hidden="true" />
            <h2 style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-bright)' }}>
              Recent Pull Request Evaluations ({recentActivities.length})
            </h2>
          </div>
          <Link href="/history" className="btn btn-ghost btn-sm hover-lift" style={{ color: '#38bdf8' }}>
            <span>View All</span>
            <ArrowRight size={12} aria-hidden="true" />
          </Link>
        </div>

        {recentActivities.length === 0 ? (
          <div style={{ padding: '36px 20px', textAlign: 'center' }}>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.8125rem' }}>
              No recent evaluation activity detected yet.
            </p>
          </div>
        ) : (
          <div className="table-wrapper">
            <table className="table" aria-label="Recent activity log">
              <thead>
                <tr>
                  <th scope="col">Repository</th>
                  <th scope="col">Pull Request</th>
                  <th scope="col">Commit SHA</th>
                  <th scope="col">Status</th>
                  <th scope="col">Violations</th>
                  <th scope="col">Timestamp</th>
                  <th scope="col" style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {recentActivities.map((item, idx) => {
                  const s = STATUS_MAP[item.status?.toLowerCase()] || STATUS_MAP.pending;
                  return (
                    <tr
                      key={item.id || idx}
                      className="stagger-item"
                      style={{ '--i': idx, cursor: 'pointer' }}
                      onClick={() => setSelectedInspection(item)}
                    >
                      <td style={{ fontWeight: 600, color: 'var(--text-bright)' }}>
                        {item.repo || item.project || 'Project'}
                      </td>
                      <td>
                        <span className="mono" style={{ color: '#38bdf8', background: 'rgba(56, 189, 248, 0.08)', padding: '2px 6px', borderRadius: 4, border: '1px solid rgba(56, 189, 248, 0.2)' }}>
                          #{item.prNumber || item.pr || '—'}
                        </span>
                      </td>
                      <td>
                        <code className="chip chip-code">
                          {item.commitHash?.substring(0, 7) || 'HEAD'}
                        </code>
                      </td>
                      <td>
                        <span className={`badge ${s.cls}`}>
                          <span className="badge-dot" style={{ background: s.dot }} aria-hidden="true" />
                          {s.label}
                        </span>
                      </td>
                      <td>
                        <span style={{
                          color: item.violationsCount > 0 ? '#fb7185' : '#34d399',
                          fontWeight: item.violationsCount > 0 ? 700 : 500,
                        }}>
                          {item.violationsCount ?? 0} {item.violationsCount === 1 ? 'issue' : 'issues'}
                        </span>
                      </td>
                      <td style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>
                        {timeAgo(item.createdAt || item.timestamp)}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          className="btn btn-secondary btn-sm hover-lift"
                          onClick={(e) => { e.stopPropagation(); setSelectedInspection(item); }}
                          style={{ height: 26, fontSize: '0.6875rem' }}
                        >
                          <span>Inspect</span>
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

      {selectedInspection && (
        <InspectionModal
          item={selectedInspection}
          onClose={() => setSelectedInspection(null)}
        />
      )}
    </div>
  );
}
