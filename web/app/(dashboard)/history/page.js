'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import {
  Clock, Eye, GitPullRequest, Activity, X,
  FolderGit2, CheckCircle2, AlertCircle, ArrowUpRight,
  Code2, Terminal, Search, ChevronLeft, ChevronRight,
  Copy, Check, ShieldCheck, Filter
} from 'lucide-react';

function timeAgo(date) {
  if (!date) return '—';
  const s = Math.floor((Date.now() - new Date(date)) / 1000);
  if (s < 60) return 'Just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

const STATUS_MAP = {
  SUCCESS:   { label: 'Passed',   cls: 'badge-success', dot: '#10b981' },
  WARNING:   { label: 'Warning',  cls: 'badge-warning', dot: '#f59e0b' },
  FAILURE:   { label: 'Failed',   cls: 'badge-danger',  dot: '#f43f5e' },
  PENDING:   { label: 'Pending',  cls: 'badge-neutral', dot: '#71717a' },
  RUNNING:   { label: 'Running',  cls: 'badge-info',    dot: '#38bdf8' },
};

function HistorySkeleton() {
  return (
    <div style={{ maxWidth: 1240 }} className="transition-page">
      <div className="page-header">
        <div className="page-header-left" style={{ gap: 8 }}>
          <div className="skeleton" style={{ width: 180, height: 28 }} />
          <div className="skeleton" style={{ width: 340, height: 14 }} />
        </div>
      </div>
      <div className="skeleton" style={{ height: 48, marginBottom: 16 }} />
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--border)', background: 'var(--bg-surface)' }}>
          <div className="skeleton" style={{ width: 160, height: 16 }} />
        </div>
        <div style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
          {[1, 2, 3, 4, 5, 6].map(i => (
            <div key={i} className="skeleton" style={{ width: '100%', height: 40 }} />
          ))}
        </div>
      </div>
    </div>
  );
}

function AnalysisDetailsModal({ analysis, onClose }) {
  const [copiedHash, setCopiedHash] = useState(false);

  useEffect(() => {
    // Lock body scroll when modal is open
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  const s = STATUS_MAP[analysis.status] || STATUS_MAP.PENDING;

  const handleCopyHash = () => {
    if (!analysis.commitHash) return;
    navigator.clipboard.writeText(analysis.commitHash);
    setCopiedHash(true);
    setTimeout(() => setCopiedHash(false), 2000);
  };

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      role="dialog"
      aria-modal="true"
      style={{ overflow: 'hidden' }}
    >
      <div className="modal modal-lg" style={{ maxHeight: '85vh', display: 'flex', flexDirection: 'column' }}>
        {/* Fixed Modal Header */}
        <div className="modal-header" style={{ flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h2 className="modal-title">PR #{analysis.prNumber} Evaluation Run</h2>
            <span className="chip mono">{analysis.project}</span>
            <span className={`badge ${s.cls}`}>
              <span className="badge-dot" style={{ background: s.dot }} aria-hidden="true" />
              {s.label}
            </span>
          </div>
          <button className="icon-btn hover-glow" onClick={onClose} aria-label="Close dialog">
            <X size={15} aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Modal Content */}
        <div className="modal-body" style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 18, padding: '20px' }}>
          {/* Metadata Row */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
            <div style={{ padding: '10px 12px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}>
              <p style={{ fontSize: '0.625rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.06em' }}>Repository</p>
              <p style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--text-bright)', marginTop: 3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {analysis.project}
              </p>
            </div>
            <div style={{ padding: '10px 12px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}>
              <p style={{ fontSize: '0.625rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.06em' }}>Pull Request</p>
              <p style={{ fontSize: '0.875rem', fontWeight: 700, color: '#38bdf8', marginTop: 3 }}>
                #{analysis.prNumber}
              </p>
            </div>
            <div style={{ padding: '10px 12px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <p style={{ fontSize: '0.625rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.06em' }}>Commit SHA</p>
                <p style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--text-bright)', fontFamily: 'var(--font-mono)', marginTop: 3 }}>
                  {analysis.commitHash?.substring(0, 7) || 'HEAD'}
                </p>
              </div>
              <button
                className="icon-btn hover-glow"
                onClick={handleCopyHash}
                title="Copy commit hash"
                style={{ width: 22, height: 22, marginTop: -2 }}
              >
                {copiedHash ? <Check size={11} color="var(--success)" /> : <Copy size={11} />}
              </button>
            </div>
            <div style={{ padding: '10px 12px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}>
              <p style={{ fontSize: '0.625rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.06em' }}>Violations Flagged</p>
              <p style={{ fontSize: '0.875rem', fontWeight: 700, color: analysis.violationsCount > 0 ? '#fb7185' : '#34d399', marginTop: 3 }}>
                {analysis.violationsCount ?? 0} {analysis.violationsCount === 1 ? 'issue' : 'issues'}
              </p>
            </div>
          </div>

          {/* Violations List / Code Diff Viewer */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <p style={{ fontSize: '0.6875rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                AST Static Violations ({analysis.violations?.length ?? 0})
              </p>
            </div>

            {analysis.violations && analysis.violations.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {analysis.violations.map((v, i) => (
                  <div key={v.id || i} className="diff-container stagger-item hover-lift" style={{ '--i': i }}>
                    <div className="diff-header">
                      <span className="mono" style={{ color: 'var(--text-bright)', fontWeight: 600 }}>
                        {v.filePath || 'src/index.ts'}:{v.lineNumber || 1}
                      </span>
                      <span className="badge badge-danger">VIOLATION</span>
                    </div>
                    <div className="diff-line diff-line-removed">
                      <span className="diff-line-number">{v.lineNumber || 1}</span>
                      <code>{v.codeSnippet || '// Non-compliant AST node flagged by static analyzer'}</code>
                    </div>
                    <div style={{ padding: '10px 14px', background: 'var(--bg-surface)', borderTop: '1px solid var(--border)', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                      <strong style={{ color: 'var(--text-bright)' }}>Rule Message:</strong> {v.message || 'Violation of security or naming convention standard.'}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="transition-page" style={{ padding: '32px 20px', textAlign: 'center', background: 'linear-gradient(180deg, rgba(16, 185, 129, 0.1) 0%, rgba(16, 185, 129, 0.02) 100%)', borderRadius: 'var(--radius-lg)', border: '1px solid var(--success-border)' }}>
                <CheckCircle2 size={26} color="#34d399" style={{ margin: '0 auto 8px' }} aria-hidden="true" />
                <p style={{ color: '#34d399', fontWeight: 700, fontSize: '0.9375rem' }}>Clean Pull Request</p>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', marginTop: 3 }}>All AST compliance checks passed with zero flagged violations.</p>
              </div>
            )}
          </div>
        </div>

        {/* Fixed Modal Footer */}
        <div className="modal-footer" style={{ flexShrink: 0 }}>
          {analysis.violationsCount > 0 && (
            <Link href="/repo-heal" className="btn btn-secondary btn-sm hover-lift" onClick={onClose}>
              Auto-Heal in Repo Heal
            </Link>
          )}
          <button className="btn btn-primary btn-sm hover-lift" onClick={onClose}>Done</button>
        </div>
      </div>
    </div>
  );
}

const ITEMS_PER_PAGE = 10;

export default function HistoryPage() {
  const [analyses, setAnalyses]                 = useState([]);
  const [projects, setProjects]                 = useState([]);
  const [loading, setLoading]                   = useState(true);
  const [selectedProject, setSelectedProject]   = useState('');
  const [selectedStatus, setSelectedStatus]     = useState('');
  const [searchQuery, setSearchQuery]           = useState('');
  const [selectedAnalysis, setSelectedAnalysis] = useState(null);
  const [currentPage, setCurrentPage]           = useState(1);

  // Single unified data-fetcher that avoids duplicate requests
  const fetchAnalysesData = useCallback(async (projId, stat) => {
    try {
      let url = '/api/analyses?limit=100';
      if (projId) url += `&projectId=${encodeURIComponent(projId)}`;
      if (stat)   url += `&status=${encodeURIComponent(stat)}`;
      const res = await fetch(url);
      const data = await res.json();
      if (data.success) {
        setAnalyses(data.analyses || []);
      }
    } catch (err) {
      console.error('Failed to fetch analyses:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  // Fetch projects and initial analyses once on mount
  useEffect(() => {
    async function init() {
      try {
        const pRes = await fetch('/api/projects');
        const pData = await pRes.json();
        if (pData.success) {
          setProjects(pData.projects || []);
        }
      } catch (err) {
        console.error('Error fetching projects:', err);
      }
      await fetchAnalysesData('', '');
    }
    init();
  }, [fetchAnalysesData]);

  // When project or status dropdown changes, fetch with new params
  const handleProjectChange = (e) => {
    const val = e.target.value;
    setSelectedProject(val);
    setCurrentPage(1);
    fetchAnalysesData(val, selectedStatus);
  };

  const handleStatusChange = (e) => {
    const val = e.target.value;
    setSelectedStatus(val);
    setCurrentPage(1);
    fetchAnalysesData(selectedProject, val);
  };

  // Client-side quick search filter (PR number, repo name, commit hash)
  const filteredAnalyses = useMemo(() => {
    if (!searchQuery.trim()) return analyses;
    const q = searchQuery.toLowerCase().trim();
    return analyses.filter(a =>
      (a.project && a.project.toLowerCase().includes(q)) ||
      (a.prNumber && String(a.prNumber).includes(q)) ||
      (a.commitHash && a.commitHash.toLowerCase().includes(q)) ||
      (a.status && a.status.toLowerCase().includes(q))
    );
  }, [analyses, searchQuery]);

  // Pagination slicing (10 items per page)
  const totalPages = Math.max(1, Math.ceil(filteredAnalyses.length / ITEMS_PER_PAGE));
  const paginatedAnalyses = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredAnalyses.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredAnalyses, currentPage]);

  // Summary counts
  const passedCount = analyses.filter(a => a.status === 'SUCCESS').length;
  const failedCount = analyses.filter(a => a.status === 'FAILURE').length;
  const warningCount = analyses.filter(a => a.status === 'WARNING').length;

  if (loading && analyses.length === 0) {
    return <HistorySkeleton />;
  }

  return (
    <div style={{ maxWidth: 1240 }}>
      {/* Header */}
      <div className="page-header">
        <div className="page-header-left">
          <h1 className="page-title">Analysis Logs</h1>
          <p className="page-subtitle">Historical archive of pull request scans and static code compliance evaluations.</p>
        </div>
      </div>

      {/* Summary Stat Pills */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 20 }}>
        <div className="card card-sm hover-lift" style={{ padding: '10px 14px', background: 'var(--bg-elevated)', borderTop: '1px solid rgba(255, 255, 255, 0.16)' }}>
          <p style={{ fontSize: '0.625rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.06em' }}>Total Scanned</p>
          <p style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-bright)', marginTop: 2 }}>{analyses.length}</p>
        </div>
        <div className="card card-sm hover-lift" style={{ padding: '10px 14px', background: 'var(--bg-elevated)', borderTop: '1px solid rgba(16, 185, 129, 0.4)' }}>
          <p style={{ fontSize: '0.625rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.06em' }}>Passed Checks</p>
          <p style={{ fontSize: '1.25rem', fontWeight: 800, color: '#34d399', marginTop: 2 }}>{passedCount}</p>
        </div>
        <div className="card card-sm hover-lift" style={{ padding: '10px 14px', background: 'var(--bg-elevated)', borderTop: '1px solid rgba(245, 158, 11, 0.4)' }}>
          <p style={{ fontSize: '0.625rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.06em' }}>Warnings</p>
          <p style={{ fontSize: '1.25rem', fontWeight: 800, color: '#fbbf24', marginTop: 2 }}>{warningCount}</p>
        </div>
        <div className="card card-sm hover-lift" style={{ padding: '10px 14px', background: 'var(--bg-elevated)', borderTop: '1px solid rgba(244, 63, 94, 0.4)' }}>
          <p style={{ fontSize: '0.625rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.06em' }}>Failures Flagged</p>
          <p style={{ fontSize: '1.25rem', fontWeight: 800, color: '#fb7185', marginTop: 2 }}>{failedCount}</p>
        </div>
      </div>

      {/* Filter & Quick Search Bar */}
      <div className="card card-sm stagger-item hover-lift" style={{ '--i': 0, display: 'flex', gap: 12, marginBottom: 20, flexWrap: 'wrap', borderTop: '1px solid rgba(255, 255, 255, 0.16)' }}>
        {/* Quick Search */}
        <div style={{ flex: 1, minWidth: 220, position: 'relative' }}>
          <input
            className="input hover-glow"
            type="text"
            placeholder="Search by PR #, repo name, commit hash…"
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
            style={{ height: 34 }}
          />
        </div>

        {/* Repository Filter */}
        <select
          className="select hover-glow"
          style={{ width: 220, height: 34, fontSize: '0.75rem' }}
          value={selectedProject}
          onChange={handleProjectChange}
          aria-label="Filter by repository"
        >
          <option value="">All Repositories ({projects.length})</option>
          {projects.map(p => <option key={p.id} value={p.id}>{p.repoOwner}/{p.repoName}</option>)}
        </select>

        {/* Status Filter */}
        <select
          className="select hover-glow"
          style={{ width: 160, height: 34, fontSize: '0.75rem' }}
          value={selectedStatus}
          onChange={handleStatusChange}
          aria-label="Filter by status"
        >
          <option value="">All Statuses</option>
          <option value="SUCCESS">Passed</option>
          <option value="WARNING">Warnings</option>
          <option value="FAILURE">Failed</option>
          <option value="PENDING">Pending</option>
        </select>
      </div>

      {!loading && filteredAnalyses.length === 0 && (
        <div className="card transition-page" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', padding: '48px 24px', gap: 14, borderStyle: 'dashed' }}>
          <div className="empty-state-icon"><Activity size={22} aria-hidden="true" /></div>
          <div>
            <h2 style={{ fontSize: '0.9375rem', fontWeight: 600, color: 'var(--text-bright)', marginBottom: 4 }}>No matching analysis records</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.8125rem', maxWidth: 360 }}>
              {searchQuery ? `No records matched query "${searchQuery}". Try clearing search.` : 'Evaluation logs will appear here when PRs are opened on connected repositories.'}
            </p>
          </div>
          {searchQuery && (
            <button className="btn btn-secondary btn-sm hover-lift" onClick={() => setSearchQuery('')}>Clear Search</button>
          )}
        </div>
      )}

      {filteredAnalyses.length > 0 && (
        <div className="card stagger-item" style={{ '--i': 1, padding: 0, overflow: 'hidden', borderTop: '1px solid rgba(255, 255, 255, 0.16)' }}>
          <div style={{ padding: '12px 18px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'var(--bg-surface)' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 500 }}>
              Showing {Math.min(filteredAnalyses.length, (currentPage - 1) * ITEMS_PER_PAGE + 1)}–{Math.min(filteredAnalyses.length, currentPage * ITEMS_PER_PAGE)} of {filteredAnalyses.length} evaluation records
            </span>
            {searchQuery && (
              <span className="badge badge-brand" style={{ fontSize: '0.6875rem' }}>Filtered by: "{searchQuery}"</span>
            )}
          </div>
          <div className="table-wrapper">
            <table className="table" aria-label="Analysis history log table">
              <thead>
                <tr>
                  <th scope="col">Repository</th>
                  <th scope="col">Pull Request</th>
                  <th scope="col">Commit SHA</th>
                  <th scope="col">Evaluation Status</th>
                  <th scope="col">Violations</th>
                  <th scope="col">Timestamp</th>
                  <th scope="col" style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {paginatedAnalyses.map((analysis, idx) => {
                  const s = STATUS_MAP[analysis.status] || STATUS_MAP.PENDING;
                  return (
                    <tr
                      key={analysis.id}
                      style={{ cursor: 'pointer' }}
                      onClick={() => setSelectedAnalysis(analysis)}
                      className="stagger-item"
                      style={{ '--i': idx }}
                    >
                      <td style={{ fontWeight: 600, color: 'var(--text-bright)' }}>{analysis.project}</td>
                      <td>
                        <span className="mono" style={{ color: '#38bdf8', background: 'rgba(56, 189, 248, 0.08)', padding: '2px 7px', borderRadius: 4, border: '1px solid rgba(56, 189, 248, 0.2)' }}>
                          #{analysis.prNumber}
                        </span>
                      </td>
                      <td>
                        <code className="chip chip-code">{analysis.commitHash?.substring(0, 7) || 'HEAD'}</code>
                      </td>
                      <td>
                        <span className={`badge ${s.cls}`}>
                          <span className="badge-dot" style={{ background: s.dot }} aria-hidden="true" />
                          {s.label}
                        </span>
                      </td>
                      <td>
                        <span style={{
                          color: analysis.violationsCount > 0 ? '#fb7185' : 'var(--text-muted)',
                          fontWeight: analysis.violationsCount > 0 ? 700 : 400,
                        }}>
                          {analysis.violationsCount ?? 0}
                        </span>
                      </td>
                      <td style={{ color: 'var(--text-muted)', fontSize: '0.75rem', whiteSpace: 'nowrap' }}>
                        {timeAgo(analysis.createdAt)}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          className="btn btn-secondary btn-sm hover-lift"
                          onClick={(e) => { e.stopPropagation(); setSelectedAnalysis(analysis); }}
                          style={{ height: 26, fontSize: '0.6875rem' }}
                        >
                          <Eye size={11} aria-hidden="true" />
                          <span>Inspect Diff</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Clean Pagination Bar */}
          {totalPages > 1 && (
            <div style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              padding: '12px 18px', borderTop: '1px solid var(--border)',
              background: 'var(--bg-surface)',
            }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                Page {currentPage} of {totalPages}
              </span>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  className="btn btn-secondary btn-sm hover-lift"
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  style={{ height: 28, padding: '0 10px', fontSize: '0.75rem' }}
                >
                  <ChevronLeft size={13} aria-hidden="true" />
                  <span>Previous</span>
                </button>
                <button
                  className="btn btn-secondary btn-sm hover-lift"
                  onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  style={{ height: 28, padding: '0 10px', fontSize: '0.75rem' }}
                >
                  <span>Next</span>
                  <ChevronRight size={13} aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {selectedAnalysis && (
        <AnalysisDetailsModal analysis={selectedAnalysis} onClose={() => setSelectedAnalysis(null)} />
      )}
    </div>
  );
}
