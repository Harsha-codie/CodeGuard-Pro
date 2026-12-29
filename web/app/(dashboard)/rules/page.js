'use client';

import { useState, useEffect, Suspense, useMemo, useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  ShieldCheck, Plus, Library, Pencil, Trash2,
  X, Check, ChevronDown, ChevronRight, Filter, AlertCircle,
  FolderGit2, Code2, Copy, Terminal, Info, Search
} from 'lucide-react';

const CATEGORY_COLORS = {
  SECURITY:      { label: 'Security',       color: '#f43f5e', bg: 'rgba(244, 63, 94, 0.12)', border: 'rgba(244, 63, 94, 0.3)' },
  NAMING:        { label: 'Naming',         color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.12)', border: 'rgba(56, 189, 248, 0.3)' },
  STYLE:         { label: 'Style',          color: '#fbbf24', bg: 'rgba(245, 158, 11, 0.12)', border: 'rgba(245, 158, 11, 0.3)' },
  BEST_PRACTICE: { label: 'Best Practice',  color: '#34d399', bg: 'rgba(16, 185, 129, 0.12)', border: 'rgba(16, 185, 129, 0.3)' },
  PERFORMANCE:   { label: 'Performance',    color: '#a78bfa', bg: 'rgba(167, 139, 250, 0.12)', border: 'rgba(167, 139, 250, 0.3)' },
};

function resolveRuleMetadata(rule) {
  const desc = (rule.description || '').trim();
  const lower = desc.toLowerCase();

  let name = rule.displayName || rule.name;
  let category = 'SECURITY';

  if (lower.includes('cryptographic') || lower.includes('md5') || lower.includes('sha1')) {
    name = 'No Deprecated Cryptography (MD5/SHA1)';
    category = 'SECURITY';
  } else if (lower.includes('shell') || lower.includes('exec') || lower.includes('command')) {
    name = 'No Arbitrary Shell Command Execution';
    category = 'SECURITY';
  } else if (lower.includes('file name') || lower.includes('kebab') || lower.includes('snake_case for files')) {
    name = 'Consistent File Naming Convention';
    category = 'NAMING';
  } else if (lower.includes('catch specific') || lower.includes('exception')) {
    name = 'Catch Specific Exception Types';
    category = 'BEST_PRACTICE';
  } else if (lower.includes('random number') || lower.includes('prng')) {
    name = 'Cryptographically Secure Random PRNG';
    category = 'SECURITY';
  } else if (lower.includes('nested ternary') || lower.includes('ternary')) {
    name = 'No Nested Ternary Expressions';
    category = 'STYLE';
  } else if (lower.includes('abbreviations') || lower.includes('cryptic')) {
    name = 'Descriptive Identifier Naming';
    category = 'NAMING';
  } else if (lower.includes('screaming_snake') || lower.includes('constants')) {
    name = 'SCREAMING_SNAKE_CASE for Constants';
    category = 'NAMING';
  } else if (lower.includes('pascalcase') || lower.includes('class name')) {
    name = 'PascalCase Class & Type Naming';
    category = 'NAMING';
  } else if (lower.includes('secret') || lower.includes('password') || lower.includes('api key')) {
    name = 'No Hardcoded Secrets or API Keys';
    category = 'SECURITY';
  } else if (lower.includes('eval') || lower.includes('dynamic code')) {
    name = 'No Dynamic Code Execution (eval)';
    category = 'SECURITY';
  } else if (lower.includes('sql') || lower.includes('injection')) {
    name = 'Parameterized SQL Queries';
    category = 'SECURITY';
  } else if (!name) {
    const firstSentence = desc.split('.')[0];
    name = firstSentence.length > 48 ? firstSentence.substring(0, 46) + '…' : firstSentence;
    category = lower.includes('name') || lower.includes('case') ? 'NAMING' : 'BEST_PRACTICE';
  }

  return { name, category, description: desc };
}

function SevBadge({ severity }) {
  const map = {
    CRITICAL: { cls: 'badge-danger',  label: 'Critical' },
    WARNING:  { cls: 'badge-warning', label: 'Warning'  },
    INFO:     { cls: 'badge-info',    label: 'Info'     },
  };
  const { cls, label } = map[severity] || map.WARNING;
  return <span className={`badge ${cls}`}>{label}</span>;
}

function ActiveToggle({ isActive, onChange }) {
  return (
    <button
      type="button"
      onClick={onChange}
      aria-pressed={isActive}
      className="hover-lift"
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 6,
        padding: '4px 10px', borderRadius: 'var(--radius-full)',
        fontSize: '0.6875rem', fontWeight: 600, cursor: 'pointer',
        border: `1px solid ${isActive ? 'rgba(16, 185, 129, 0.35)' : 'var(--border)'}`,
        background: isActive ? 'linear-gradient(180deg, rgba(16, 185, 129, 0.16) 0%, rgba(16, 185, 129, 0.04) 100%)' : 'var(--bg-elevated)',
        color: isActive ? '#34d399' : 'var(--text-muted)',
        boxShadow: isActive ? '0 0 10px rgba(16, 185, 129, 0.2)' : 'none',
        transition: 'all 150ms cubic-bezier(0.16, 1, 0.3, 1)',
      }}
    >
      <span style={{
        width: 6, height: 6, borderRadius: '50%',
        background: isActive ? '#10b981' : 'var(--text-muted)',
        boxShadow: isActive ? '0 0 6px #10b981' : 'none',
        transition: 'background 150ms ease',
      }} aria-hidden="true" />
      {isActive ? 'Active' : 'Disabled'}
    </button>
  );
}

function EditRuleModal({ rule, onClose, onSave }) {
  const [formData, setFormData] = useState({
    id: rule.id,
    description: rule.description,
    displayName: rule.displayName || rule.name || '',
    language: rule.language || 'javascript',
    severity: rule.severity || 'WARNING',
    treeSitterQuery: rule.treeSitterQuery || '',
    isActive: rule.isActive,
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onClose]);

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    await onSave(formData);
    setSaving(false);
  }

  return (
    <div className="modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      role="dialog" aria-modal="true">
      <div className="modal">
        <div className="modal-header">
          <h2 className="modal-title">Edit Compliance Rule</h2>
          <button className="icon-btn hover-glow" onClick={onClose} aria-label="Close">
            <X size={15} aria-hidden="true" />
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="form-group">
              <label htmlFor="edit-name">Rule Title / Name</label>
              <input id="edit-name" className="input hover-glow"
                value={formData.displayName}
                placeholder="e.g. No Deprecated Cryptography"
                onChange={(e) => setFormData(p => ({ ...p, displayName: e.target.value }))}
              />
            </div>
            <div className="form-group">
              <label htmlFor="edit-desc">Full Rule Description</label>
              <textarea id="edit-desc" className="textarea hover-glow" rows={3}
                value={formData.description}
                onChange={(e) => setFormData(p => ({ ...p, description: e.target.value }))}
                required
              />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div className="form-group">
                <label htmlFor="edit-lang">Language</label>
                <select id="edit-lang" className="select hover-glow"
                  value={formData.language}
                  onChange={(e) => setFormData(p => ({ ...p, language: e.target.value }))}>
                  <option value="javascript">JavaScript</option>
                  <option value="typescript">TypeScript</option>
                  <option value="python">Python</option>
                  <option value="java">Java</option>
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="edit-sev">Severity</label>
                <select id="edit-sev" className="select hover-glow"
                  value={formData.severity}
                  onChange={(e) => setFormData(p => ({ ...p, severity: e.target.value }))}>
                  <option value="WARNING">Warning</option>
                  <option value="CRITICAL">Critical</option>
                  <option value="INFO">Info</option>
                </select>
              </div>
            </div>
            <div className="form-group">
              <label htmlFor="edit-query">Tree-sitter AST Query</label>
              <textarea id="edit-query" className="textarea hover-glow" rows={4}
                style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem' }}
                value={formData.treeSitterQuery}
                placeholder="Leave empty for AI AST auto-generation"
                onChange={(e) => setFormData(p => ({ ...p, treeSitterQuery: e.target.value }))}
              />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}>
              <input type="checkbox" id="edit-active"
                checked={formData.isActive}
                onChange={(e) => setFormData(p => ({ ...p, isActive: e.target.checked }))}
                style={{ width: 16, height: 16, cursor: 'pointer', accentColor: 'var(--accent)' }}
              />
              <label htmlFor="edit-active" style={{ cursor: 'pointer', marginBottom: 0, color: 'var(--text-primary)', fontSize: '0.8125rem' }}>
                Rule is actively enforced on pull requests
              </label>
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary btn-sm hover-lift" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary btn-sm hover-lift" disabled={saving}>
              {saving ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function TemplateImportModal({ templates, projects, selectedProject, onProjectChange, onClose, onSave, saving }) {
  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onClose]);

  return (
    <div className="modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      role="dialog" aria-modal="true">
      <div className="modal">
        <div className="modal-header">
          <h2 className="modal-title">Import {templates.length} Rule{templates.length !== 1 ? 's' : ''}</h2>
          <button className="icon-btn hover-glow" onClick={onClose} aria-label="Close">
            <X size={15} aria-hidden="true" />
          </button>
        </div>
        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {projects.length > 1 && (
            <div className="form-group">
              <label htmlFor="import-project">Target Repository</label>
              <select id="import-project" className="select hover-glow"
                value={selectedProject || ''}
                onChange={(e) => onProjectChange(e.target.value)}>
                {projects.map(p => (
                  <option key={p.id} value={p.id}>{p.repoOwner}/{p.repoName}</option>
                ))}
              </select>
            </div>
          )}
          <div>
            <p style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 8 }}>
              Selected Rules for Import:
            </p>
            <div style={{ border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', overflowY: 'auto', maxHeight: 240 }}>
              {templates.map((t, i) => (
                <div key={t.id} className="stagger-item" style={{
                  '--i': i,
                  display: 'flex', alignItems: 'center', gap: 10,
                  padding: '10px 14px',
                  borderBottom: i < templates.length - 1 ? '1px solid var(--border-subtle)' : 'none',
                  background: 'var(--bg-surface)',
                }}>
                  <Check size={14} color="var(--success)" aria-hidden="true" />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--text-bright)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {t.displayName || t.name}
                    </p>
                    <p style={{ fontSize: '0.6875rem', color: 'var(--text-muted)' }}>
                      {t.category} · {t.severity}
                    </p>
                  </div>
                  <SevBadge severity={t.severity} />
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="modal-footer">
          <button type="button" className="btn btn-secondary btn-sm hover-lift" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-primary btn-sm hover-lift" onClick={onSave}
            disabled={saving || !selectedProject}>
            {saving ? 'Importing…' : `Import ${templates.length} Rule${templates.length !== 1 ? 's' : ''}`}
          </button>
        </div>
      </div>
    </div>
  );
}

function RulesSkeleton() {
  return (
    <div className="card transition-page" style={{ padding: 0, overflow: 'hidden' }}>
      <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--border)', background: 'var(--bg-surface)' }}>
        <div className="skeleton" style={{ width: 180, height: 16 }} />
      </div>
      <div style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="skeleton" style={{ width: '100%', height: 42 }} />
        ))}
      </div>
    </div>
  );
}

function RulesContent() {
  const searchParams = useSearchParams();
  const [rules, setRules]                   = useState([]);
  const [loading, setLoading]               = useState(true);
  const [projects, setProjects]             = useState([]);
  const [selectedProject, setSelectedProject] = useState(null);
  const [editingRule, setEditingRule]       = useState(null);
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [pendingTemplates, setPendingTemplates]   = useState([]);
  const [savingTemplates, setSavingTemplates]     = useState(false);
  const [expandedRuleId, setExpandedRuleId]       = useState(null);
  const [searchQuery, setSearchQuery]             = useState('');

  useEffect(() => {
    const fromTemplates = searchParams.get('fromTemplates');
    if (fromTemplates === 'true') {
      const stored = localStorage.getItem('selectedTemplates');
      if (stored) {
        try {
          const ids = JSON.parse(stored);
          if (ids.length > 0) fetchTemplatesById(ids);
        } catch {}
        localStorage.removeItem('selectedTemplates');
      }
    }
  }, [searchParams]);

  async function fetchTemplatesById(ids) {
    try {
      const res  = await fetch('/api/rules/templates?format=abstract');
      const data = await res.json();
      if (data.success) {
        const selected = data.rules.filter(r => ids.includes(r.id));
        if (selected.length > 0) { setPendingTemplates(selected); setShowTemplateModal(true); }
      }
    } catch {}
  }

  const fetchProjects = useCallback(async () => {
    try {
      const res  = await fetch('/api/projects');
      const data = await res.json();
      if (data.success && data.projects?.length > 0) {
        setProjects(data.projects);
        const pId = searchParams.get('projectId') || data.projects[0].id;
        setSelectedProject(pId);
      } else {
        setProjects([]);
        setLoading(false);
      }
    } catch { setLoading(false); }
  }, [searchParams]);

  const fetchRules = useCallback(async () => {
    if (!selectedProject) return;
    setLoading(true);
    try {
      const res  = await fetch(`/api/rules?projectId=${selectedProject}`);
      const data = await res.json();
      if (data.success) setRules(data.rules || []);
    } catch {} finally { setLoading(false); }
  }, [selectedProject]);

  useEffect(() => { fetchProjects(); }, [fetchProjects]);
  useEffect(() => { fetchRules(); }, [fetchRules]);

  async function handleSaveTemplates() {
    if (!selectedProject || pendingTemplates.length === 0) return;
    setSavingTemplates(true);
    try {
      const rulesToCreate = pendingTemplates.map(t => ({
        description: t.description, displayName: t.displayName || t.name,
        name: t.name, language: 'javascript', severity: t.severity,
        treeSitterQuery: '', aiExplanation: `From template: ${t.name} (${t.patternType})`,
      }));
      const res  = await fetch('/api/rules', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId: selectedProject, rules: rulesToCreate }),
      });
      const data = await res.json();
      if (data.success) { setShowTemplateModal(false); setPendingTemplates([]); fetchRules(); }
      else alert('Failed: ' + data.error);
    } catch { alert('Error saving rules'); }
    finally { setSavingTemplates(false); }
  }

  async function handleUpdateRule(updatedRule) {
    try {
      const res  = await fetch('/api/rules', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedRule),
      });
      const data = await res.json();
      if (data.success) { setRules(rs => rs.map(r => r.id === updatedRule.id ? data.rule : r)); setEditingRule(null); }
      else alert('Failed: ' + data.error);
    } catch { alert('Error updating rule'); }
  }

  async function handleDeleteRule(ruleId) {
    if (!confirm('Delete this compliance rule?')) return;
    try {
      const res  = await fetch(`/api/rules?id=${ruleId}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) setRules(rs => rs.filter(r => r.id !== ruleId));
    } catch { alert('Error deleting rule'); }
  }

  async function handleToggleActive(rule) {
    await handleUpdateRule({ id: rule.id, isActive: !rule.isActive });
  }

  // Filter rules by search query
  const filteredRules = useMemo(() => {
    if (!searchQuery.trim()) return rules;
    const q = searchQuery.toLowerCase().trim();
    return rules.filter(r => {
      const meta = resolveRuleMetadata(r);
      return meta.name.toLowerCase().includes(q) ||
             meta.description.toLowerCase().includes(q) ||
             meta.category.toLowerCase().includes(q) ||
             (r.language && r.language.toLowerCase().includes(q));
    });
  }, [rules, searchQuery]);

  if (!loading && projects.length === 0) {
    return (
      <div style={{ maxWidth: 1240 }} className="transition-page">
        <div className="page-header">
          <div className="page-header-left">
            <h1 className="page-title">Compliance Rules</h1>
          </div>
        </div>
        <div className="card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', padding: '48px 24px', gap: 14, borderStyle: 'dashed' }}>
          <div className="empty-state-icon"><FolderGit2 size={22} aria-hidden="true" /></div>
          <div>
            <h2 style={{ fontSize: '0.9375rem', fontWeight: 600, color: 'var(--text-bright)', marginBottom: 4 }}>No repositories connected</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.8125rem', maxWidth: 340 }}>Connect a GitHub repository first to start managing compliance rule sets.</p>
          </div>
          <Link href="/projects" className="btn btn-primary btn-sm hover-lift">Connect Repository</Link>
        </div>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 1240 }}>
      {/* Header */}
      <div className="page-header">
        <div className="page-header-left">
          <h1 className="page-title">Compliance Rules</h1>
          <p className="page-subtitle">Configure AST-level static enforcement rules evaluated against every pull request.</p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <Link href="/rules/templates" className="btn btn-secondary btn-sm hover-lift">
            <Library size={13} aria-hidden="true" />
            <span>Rule Library</span>
          </Link>
          <Link href="/rules/new" className="btn btn-primary btn-sm hover-lift" style={{ background: 'linear-gradient(135deg, #38bdf8 0%, #0284c7 100%)', border: 'none' }}>
            <Plus size={13} aria-hidden="true" />
            <span>Create Rule</span>
          </Link>
        </div>
      </div>

      {/* Target Repo Switcher & Search Bar */}
      <div style={{ marginBottom: 18, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <label htmlFor="repo-select" style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: 0, fontWeight: 700 }}>
            REPOSITORY:
          </label>
          <select id="repo-select" className="select hover-glow" style={{ minWidth: 260, height: 34, fontSize: '0.75rem', borderColor: 'rgba(56, 189, 248, 0.3)' }}
            value={selectedProject || ''}
            onChange={(e) => setSelectedProject(e.target.value)}>
            {projects.map(p => (
              <option key={p.id} value={p.id}>{p.repoOwner}/{p.repoName}</option>
            ))}
          </select>
        </div>

        <div style={{ minWidth: 260, position: 'relative' }}>
          <input
            className="input hover-glow"
            type="text"
            placeholder="Search rules by name, category, or keyword…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ height: 34, fontSize: '0.75rem', borderColor: 'rgba(56, 189, 248, 0.2)' }}
          />
        </div>
      </div>

      {loading && <RulesSkeleton />}

      {!loading && rules.length === 0 && (
        <div className="card transition-page" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', padding: '48px 24px', gap: 14, borderStyle: 'dashed' }}>
          <div className="empty-state-icon"><ShieldCheck size={22} aria-hidden="true" /></div>
          <div>
            <h2 style={{ fontSize: '0.9375rem', fontWeight: 600, color: 'var(--text-bright)', marginBottom: 4 }}>No rules configured for this repository</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.8125rem', maxWidth: 340 }}>Import standard rules from the template library or synthesize custom rules with AI.</p>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <Link href="/rules/templates" className="btn btn-primary btn-sm hover-lift">Browse Rule Library</Link>
            <Link href="/rules/new" className="btn btn-secondary btn-sm hover-lift">Create Custom Rule</Link>
          </div>
        </div>
      )}

      {!loading && rules.length > 0 && (
        <div className="card stagger-item" style={{ '--i': 1, padding: 0, overflow: 'hidden', borderTop: '1px solid rgba(56, 189, 248, 0.35)', boxShadow: '0 12px 36px rgba(0,0,0,0.6)' }}>
          <div style={{ padding: '12px 18px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'var(--bg-surface)' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
              {filteredRules.length} rule{filteredRules.length !== 1 ? 's' : ''} configured · <span style={{ color: '#34d399' }}>{filteredRules.filter(r => r.isActive).length} active</span>
            </span>
            {searchQuery && (
              <span className="badge badge-info" style={{ fontSize: '0.6875rem' }}>Filtered by: &quot;{searchQuery}&quot;</span>
            )}
          </div>
          <div className="table-wrapper">
            <table className="table" aria-label="Compliance rules table">
              <thead>
                <tr>
                  <th scope="col" style={{ width: '45%' }}>Rule Name & Category</th>
                  <th scope="col">Target Language</th>
                  <th scope="col">Severity</th>
                  <th scope="col">Enforcement Status</th>
                  <th scope="col" style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredRules.map((rule, idx) => {
                  const meta = resolveRuleMetadata(rule);
                  const catStyle = CATEGORY_COLORS[meta.category] || CATEGORY_COLORS.SECURITY;
                  const isExpanded = expandedRuleId === rule.id;

                  return (
                    <tr
                      key={rule.id}
                      className="stagger-item"
                      style={{
                        '--i': idx,
                        background: isExpanded ? 'rgba(56, 189, 248, 0.04)' : undefined,
                        borderLeft: isExpanded ? '3px solid #38bdf8' : '3px solid transparent',
                        transition: 'all 120ms ease',
                      }}
                    >
                      <td style={{ maxWidth: 440 }}>
                        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                          <button
                            onClick={() => setExpandedRuleId(isExpanded ? null : rule.id)}
                            className="icon-btn hover-glow"
                            style={{ width: 22, height: 22, marginTop: 1, color: isExpanded ? '#38bdf8' : 'var(--text-muted)' }}
                            title={isExpanded ? 'Hide rule description' : 'View full rule description'}
                          >
                            {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                          </button>
                          <div>
                            {/* Prominent Rule Title */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                              <span style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--text-bright)', letterSpacing: '-0.01em' }}>
                                {meta.name}
                              </span>
                              <span
                                className="chip"
                                style={{
                                  fontSize: '0.625rem',
                                  padding: '1px 6px',
                                  background: catStyle.bg,
                                  borderColor: catStyle.border,
                                  color: catStyle.color,
                                  fontWeight: 700,
                                }}
                              >
                                {catStyle.label}
                              </span>
                            </div>

                            {/* Collapsible / Expandable Description Card */}
                            {isExpanded ? (
                              <div className="transition-page" style={{ marginTop: 8, padding: '10px 12px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}>
                                <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                                  <strong>Description:</strong> {meta.description}
                                </p>
                                {rule.treeSitterQuery && (
                                  <div style={{ marginTop: 8, padding: '6px 10px', background: '#090909', borderRadius: 4, border: '1px solid var(--border-subtle)' }}>
                                    <span style={{ fontSize: '0.625rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>AST Query:</span>
                                    <code style={{ display: 'block', fontSize: '0.6875rem', color: '#38bdf8', marginTop: 2, whiteSpace: 'pre-wrap' }}>
                                      {rule.treeSitterQuery}
                                    </code>
                                  </div>
                                )}
                              </div>
                            ) : (
                              <p
                                onClick={() => setExpandedRuleId(rule.id)}
                                style={{
                                  fontSize: '0.6875rem',
                                  color: 'var(--text-muted)',
                                  marginTop: 3,
                                  cursor: 'pointer',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap',
                                  maxWidth: 380,
                                }}
                                className="hover-glow"
                                title="Click to view full description"
                              >
                                {meta.description}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className="chip chip-code">{rule.language || 'javascript'}</span>
                      </td>
                      <td>
                        <SevBadge severity={rule.severity} />
                      </td>
                      <td>
                        <ActiveToggle isActive={rule.isActive} onChange={() => handleToggleActive(rule)} />
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: 6 }}>
                          <button className="icon-btn hover-glow" onClick={() => setEditingRule(rule)} title="Edit rule" aria-label="Edit rule">
                            <Pencil size={13} aria-hidden="true" />
                          </button>
                          <button className="icon-btn icon-btn-danger hover-glow" onClick={() => handleDeleteRule(rule.id)} title="Delete rule" aria-label="Delete rule">
                            <Trash2 size={13} aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {editingRule && (
        <EditRuleModal rule={editingRule} onClose={() => setEditingRule(null)} onSave={handleUpdateRule} />
      )}
      {showTemplateModal && (
        <TemplateImportModal
          templates={pendingTemplates} projects={projects}
          selectedProject={selectedProject} onProjectChange={setSelectedProject}
          onClose={() => { setShowTemplateModal(false); setPendingTemplates([]); }}
          onSave={handleSaveTemplates} saving={savingTemplates}
        />
      )}
    </div>
  );
}

export default function RulesPage() {
  return (
    <Suspense fallback={<RulesSkeleton />}>
      <RulesContent />
    </Suspense>
  );
}
