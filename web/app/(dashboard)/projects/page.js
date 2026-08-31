'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Plus, FolderGit2, ExternalLink, Trash2,
  ShieldCheck, GitPullRequest, Clock, X,
  CheckCircle2, AlertCircle, ArrowUpRight
} from 'lucide-react';

function timeAgo(date) {
  if (!date) return 'Never';
  const s = Math.floor((Date.now() - new Date(date)) / 1000);
  if (s < 60)    return 'Just now';
  if (s < 3600)  return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

function ProjectsSkeleton() {
  return (
    <div style={{ maxWidth: 1240 }} className="transition-page">
      <div className="page-header">
        <div className="page-header-left" style={{ gap: 8 }}>
          <div className="skeleton" style={{ width: 180, height: 28 }} />
          <div className="skeleton" style={{ width: 340, height: 14 }} />
        </div>
        <div className="skeleton" style={{ width: 150, height: 34 }} />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: 16 }}>
        {[1, 2, 3].map(i => (
          <div key={i} className="card" style={{ height: 190, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', gap: 10 }}>
              <div className="skeleton" style={{ width: 34, height: 34, borderRadius: 'var(--radius-sm)' }} />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
                <div className="skeleton" style={{ width: '60%', height: 16 }} />
                <div className="skeleton" style={{ width: '40%', height: 12 }} />
              </div>
            </div>
            <div className="skeleton" style={{ width: '100%', height: 48 }} />
            <div className="skeleton" style={{ width: '100%', height: 26 }} />
          </div>
        ))}
      </div>
    </div>
  );
}

function AddProjectModal({ onClose, onProjectAdded }) {
  const [formData, setFormData] = useState({ repoOwner: '', repoName: '', repoUrl: '' });
  const [saving, setSaving]     = useState(false);
  const [error, setError]       = useState('');

  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onClose]);

  function handleRepoUrlChange(url) {
    const match = url.match(/github\.com\/([^/]+)\/([^/]+)/);
    if (match) {
      setFormData({ repoUrl: url, repoOwner: match[1], repoName: match[2].replace('.git', '') });
    } else {
      setFormData(prev => ({ ...prev, repoUrl: url }));
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (!formData.repoOwner.trim() || !formData.repoName.trim()) {
      setError('Repository owner and name are required.');
      return;
    }
    setSaving(true);
    try {
      const repoUrl = formData.repoUrl || `https://github.com/${formData.repoOwner}/${formData.repoName}`;
      const res  = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          repoOwner:    formData.repoOwner.trim(),
          repoName:     formData.repoName.trim(),
          repoUrl,
          githubRepoId: Date.now(),
        }),
      });
      const data = await res.json();
      if (data.success) {
        onProjectAdded(data.project);
      } else {
        setError(data.error || 'Failed to create project.');
      }
    } catch {
      setError('Network error — unable to create repository.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      role="dialog"
      aria-modal="true"
    >
      <div className="modal">
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <FolderGit2 size={17} color="var(--accent)" aria-hidden="true" />
            <h2 className="modal-title">Connect Repository</h2>
          </div>
          <button className="icon-btn hover-glow" onClick={onClose} aria-label="Close dialog">
            <X size={15} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {error && (
              <div className="alert alert-danger" role="alert">
                <AlertCircle size={15} aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <div className="form-group">
              <label htmlFor="repo-url">GitHub Repository URL</label>
              <input
                id="repo-url"
                className="input hover-glow"
                type="text"
                value={formData.repoUrl}
                onChange={(e) => handleRepoUrlChange(e.target.value)}
                placeholder="https://github.com/owner/repository"
              />
              <p style={{ fontSize: '0.6875rem', color: 'var(--text-muted)' }}>
                Paste URL to automatically extract owner and repository name
              </p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div className="form-group">
                <label htmlFor="repo-owner">Owner *</label>
                <input
                  id="repo-owner"
                  className="input hover-glow"
                  type="text"
                  value={formData.repoOwner}
                  onChange={(e) => setFormData(p => ({ ...p, repoOwner: e.target.value }))}
                  placeholder="e.g. acme"
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="repo-name">Repository Name *</label>
                <input
                  id="repo-name"
                  className="input hover-glow"
                  type="text"
                  value={formData.repoName}
                  onChange={(e) => setFormData(p => ({ ...p, repoName: e.target.value }))}
                  placeholder="e.g. core-api"
                  required
                />
              </div>
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary btn-sm hover-lift" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary btn-sm hover-lift" disabled={saving}>
              {saving ? 'Connecting…' : 'Connect Repository'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function ProjectsPage() {
  const [projects, setProjects]       = useState([]);
  const [loading, setLoading]         = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [deleting, setDeleting]       = useState(null);

  useEffect(() => {
    fetchProjects();
  }, []);

  async function fetchProjects() {
    try {
      const res  = await fetch('/api/projects');
      const data = await res.json();
      if (data.success) setProjects(data.projects || []);
    } catch (err) {
      console.error('Error fetching projects:', err);
    } finally {
      setLoading(false);
    }
  }

  async function handleDeleteProject(projectId) {
    if (!confirm('Are you sure you want to disconnect this repository? Rule sets and analysis logs will be removed.')) return;
    setDeleting(projectId);
    try {
      const res  = await fetch(`/api/projects?id=${projectId}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        setProjects(ps => ps.filter(p => p.id !== projectId));
      } else {
        alert('Failed to delete: ' + data.error);
      }
    } catch {
      alert('Error deleting project.');
    } finally {
      setDeleting(null);
    }
  }

  if (loading) {
    return <ProjectsSkeleton />;
  }

  return (
    <div style={{ maxWidth: 1240 }}>
      {/* Header */}
      <div className="page-header">
        <div className="page-header-left">
          <h1 className="page-title">Repositories</h1>
          <p className="page-subtitle">Manage connected GitHub codebases and assign compliance rule sets.</p>
        </div>
        <button className="btn btn-primary btn-sm hover-lift" onClick={() => setShowAddModal(true)}>
          <Plus size={13} aria-hidden="true" />
          <span>Connect Repository</span>
        </button>
      </div>

      {!loading && projects.length === 0 && (
        <div className="card transition-page" style={{
          display: 'flex', flexDirection: 'column', alignItems: 'center',
          textAlign: 'center', padding: '48px 24px', gap: 14, borderStyle: 'dashed',
        }}>
          <div className="empty-state-icon">
            <FolderGit2 size={22} aria-hidden="true" />
          </div>
          <div>
            <h2 style={{ fontSize: '0.9375rem', fontWeight: 600, color: 'var(--text-bright)', marginBottom: 4 }}>
              No repositories connected
            </h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.8125rem', maxWidth: 340 }}>
              Connect a GitHub repository to automatically start scanning pull requests for security and compliance violations.
            </p>
          </div>
          <button className="btn btn-primary btn-sm hover-lift" onClick={() => setShowAddModal(true)}>
            <Plus size={13} aria-hidden="true" />
            <span>Connect First Repository</span>
          </button>
        </div>
      )}

      {!loading && projects.length > 0 && (
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))',
          gap: 16,
        }}>
          {projects.map((project, idx) => (
            <div
              key={project.id}
              className="card card-hover hover-lift stagger-item"
              style={{
                '--i': idx,
                display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
                gap: 16, minHeight: 175,
                borderTop: '1px solid rgba(255, 255, 255, 0.18)',
              }}
            >
              {/* Top Row */}
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                  <div style={{
                    width: 36, height: 36, borderRadius: 'var(--radius-sm)',
                    background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.08) 0%, rgba(255, 255, 255, 0.02) 100%)',
                    border: '1px solid var(--border)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    color: 'var(--text-bright)', flexShrink: 0,
                    boxShadow: 'inset 0 1px 0 0 rgba(255, 255, 255, 0.08)',
                  }}>
                    <FolderGit2 size={18} aria-hidden="true" />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <p style={{
                      fontSize: '0.9375rem', fontWeight: 700, color: 'var(--text-bright)',
                      overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                    }}>
                      {project.repoName}
                    </p>
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      {project.repoOwner}
                    </p>
                  </div>
                </div>
                <a
                  href={project.repoUrl || `https://github.com/${project.repoOwner}/${project.repoName}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="icon-btn hover-glow"
                  title="Open GitHub"
                  aria-label="Open GitHub"
                >
                  <ArrowUpRight size={14} aria-hidden="true" />
                </a>
              </div>

              {/* Metrics Segment */}
              <div style={{
                display: 'grid', gridTemplateColumns: '1fr 1fr',
                gap: 8, padding: '10px 12px', background: 'var(--bg-surface)',
                borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)',
              }}>
                <div>
                  <p style={{ fontSize: '0.625rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.06em' }}>
                    Active Rules
                  </p>
                  <p style={{ fontSize: '1.125rem', fontWeight: 800, color: '#34d399', marginTop: 2 }}>
                    {project.rulesCount ?? 0}
                  </p>
                </div>
                <div>
                  <p style={{ fontSize: '0.625rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.06em' }}>
                    Evaluations
                  </p>
                  <p style={{ fontSize: '1.125rem', fontWeight: 800, color: 'var(--text-bright)', marginTop: 2 }}>
                    {project.analysisCount ?? 0}
                  </p>
                </div>
              </div>

              {/* Card Footer Actions */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '0.6875rem', color: 'var(--text-muted)' }}>
                  Added {timeAgo(project.createdAt)}
                </span>
                <div style={{ display: 'flex', gap: 6 }}>
                  <Link
                    href={`/rules?projectId=${project.id}`}
                    className="btn btn-secondary btn-sm hover-lift"
                    style={{ height: 26, fontSize: '0.6875rem', padding: '0 10px' }}
                  >
                    <ShieldCheck size={12} color="var(--accent)" aria-hidden="true" />
                    <span>Rules ({project.rulesCount ?? 0})</span>
                  </Link>
                  <button
                    className="icon-btn icon-btn-danger hover-glow"
                    onClick={() => handleDeleteProject(project.id)}
                    disabled={deleting === project.id}
                    title="Delete repository"
                    aria-label="Delete repository"
                    style={{ width: 26, height: 26 }}
                  >
                    <Trash2 size={12} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showAddModal && (
        <AddProjectModal
          onClose={() => setShowAddModal(false)}
          onProjectAdded={(p) => {
            setProjects(ps => [p, ...ps]);
            setShowAddModal(false);
          }}
        />
      )}
    </div>
  );
}
