'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  ShieldCheck, Search, Check, Sparkles, Filter,
  ArrowRight, X, Layers, Code2, CheckCircle2,
  FileCode, Terminal, ChevronRight, Plus, Copy
} from 'lucide-react';

const CATEGORIES = [
  { id: 'ALL',           label: 'All Rules' },
  { id: 'SECURITY',      label: 'Security',       color: '#f43f5e' },
  { id: 'NAMING',        label: 'Naming',         color: '#38bdf8' },
  { id: 'STYLE',         label: 'Code Style',     color: '#f59e0b' },
  { id: 'BEST_PRACTICE', label: 'Best Practices', color: '#10b981' },
  { id: 'PERFORMANCE',   label: 'Performance',    color: '#a78bfa' },
];

function getSampleDiff(template) {
  const d = (template?.name || template?.description || '').toLowerCase();
  if (d.includes('secret') || d.includes('password') || d.includes('key')) {
    return {
      file: 'src/config/auth.ts',
      before: '-  const apiKey = "sk_live_9941a82b9921"; // 🔴 Hardcoded Secret',
      after:  '+  const apiKey = process.env.AUTH_SECRET; // 🟢 Compliant Environment Variable',
    };
  }
  if (d.includes('underscore') || d.includes('camel') || d.includes('name')) {
    return {
      file: 'src/utils/format.ts',
      before: '-  function get_user_session(user_id: string) {',
      after:  '+  function getUserSession(userId: string) {',
    };
  }
  if (d.includes('eval') || d.includes('exec')) {
    return {
      file: 'src/engine/runner.ts',
      before: '-  const result = eval(userPayload); // 🔴 Arbitrary Execution',
      after:  '+  const result = JSON.parse(userPayload); // 🟢 Safe Parsing',
    };
  }
  return {
    file: 'src/index.ts',
    before: '-  const data = query(req.body); // 🔴 Non-compliant Pattern',
    after:  '+  const data = sanitizeAndQuery(req.body); // 🟢 Compliant AST Structure',
  };
}

function TemplatesSkeleton() {
  return (
    <div style={{ maxWidth: 1280 }} className="transition-page">
      <div className="page-header">
        <div className="page-header-left" style={{ gap: 8 }}>
          <div className="skeleton" style={{ width: 240, height: 28 }} />
          <div className="skeleton" style={{ width: 380, height: 14 }} />
        </div>
      </div>
      <div className="skeleton" style={{ height: 48, marginBottom: 16 }} />
      <div className="split-pane" style={{ gridTemplateColumns: '360px 1fr' }}>
        <div className="skeleton" style={{ height: 620 }} />
        <div className="skeleton" style={{ height: 620 }} />
      </div>
    </div>
  );
}

export default function RuleTemplatesPage() {
  const router = useRouter();
  const [templates, setTemplates]                 = useState([]);
  const [loading, setLoading]                     = useState(true);
  const [selectedCategory, setSelectedCategory]   = useState('ALL');
  const [selectedLanguage, setSelectedLanguage]   = useState('all');
  const [selectedTemplates, setSelectedTemplates] = useState([]);
  const [activeTemplate, setActiveTemplate]       = useState(null);
  const [searchQuery, setSearchQuery]             = useState('');
  const [copiedQuery, setCopiedQuery]             = useState(false);

  const fetchTemplates = useCallback(async () => {
    try {
      const format = selectedLanguage !== 'all' ? 'generated' : 'abstract';
      const langParam = selectedLanguage !== 'all' ? `&language=${selectedLanguage}` : '';
      const res = await fetch(`/api/rules/templates?format=${format}${langParam}`);
      const data = await res.json();
      if (data.success) {
        const list = data.rules || data.templates || [];
        setTemplates(list);
        if (list.length > 0) setActiveTemplate(list[0]);
      }
    } catch {
      console.error('Failed to load templates');
    } finally {
      setLoading(false);
    }
  }, [selectedLanguage]);

  useEffect(() => {
    fetchTemplates();
  }, [fetchTemplates]);

  const toggleTemplateSelection = (templateId, e) => {
    if (e) e.stopPropagation();
    setSelectedTemplates(prev =>
      prev.includes(templateId)
        ? prev.filter(id => id !== templateId)
        : [...prev, templateId]
    );
  };

  const filteredTemplates = templates.filter(t => {
    const matchesCategory = selectedCategory === 'ALL' || t.category === selectedCategory;
    const matchesLanguage = selectedLanguage === 'all' || !t.language || t.language === selectedLanguage;
    const matchesSearch = searchQuery === '' ||
      t.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (t.displayName && t.displayName.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesCategory && matchesLanguage && matchesSearch;
  });

  const handleApplySelected = () => {
    const toSave = selectedTemplates.length > 0 ? selectedTemplates : (activeTemplate ? [activeTemplate.id] : []);
    localStorage.setItem('selectedTemplates', JSON.stringify(toSave));
    router.push('/rules?fromTemplates=true');
  };

  const handleCopyQuery = () => {
    if (!activeTemplate) return;
    const q = activeTemplate.treeSitterQuery || `(program\n  (statement_block\n    pattern: ("${activeTemplate.name}") @violation))`;
    navigator.clipboard.writeText(q);
    setCopiedQuery(true);
    setTimeout(() => setCopiedQuery(false), 2000);
  };

  if (loading) {
    return <TemplatesSkeleton />;
  }

  const sampleDiff = activeTemplate ? getSampleDiff(activeTemplate) : null;
  const isCurrentSelected = activeTemplate && selectedTemplates.includes(activeTemplate.id);

  return (
    <div style={{ maxWidth: 1280, paddingBottom: 80 }}>
      {/* Header */}
      <div className="page-header">
        <div className="page-header-left">
          <h1 className="page-title">Compliance Rule Library</h1>
          <p className="page-subtitle">Pre-validated static AST queries for security, naming standards, and clean code conventions.</p>
        </div>
      </div>

      {/* Filter / Search Bar (21st.dev Segmented Control) */}
      <div className="card card-sm stagger-item" style={{ '--i': 0, display: 'flex', gap: 12, alignItems: 'center', marginBottom: 18, flexWrap: 'wrap', borderTop: '1px solid rgba(255, 255, 255, 0.16)' }}>
        <div style={{ flex: 1, minWidth: 240, position: 'relative' }}>
          <input
            className="input hover-glow"
            type="text"
            placeholder="Search 50 pre-built rules (e.g. secret, eval, naming)…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ height: 34 }}
          />
        </div>
        <div style={{ display: 'flex', gap: 6, overflowX: 'auto', padding: '2px 0' }}>
          {CATEGORIES.map(cat => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`btn btn-sm hover-lift ${selectedCategory === cat.id ? 'btn-secondary' : 'btn-ghost'}`}
              style={{
                fontSize: '0.75rem', height: 30,
                borderColor: selectedCategory === cat.id ? 'rgba(16, 185, 129, 0.3)' : 'transparent',
                background: selectedCategory === cat.id ? 'linear-gradient(180deg, rgba(16, 185, 129, 0.15) 0%, rgba(16, 185, 129, 0.05) 100%)' : 'transparent',
                color: selectedCategory === cat.id ? '#ffffff' : 'var(--text-secondary)',
              }}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* 2-Pane Split-View Catalog Explorer */}
      <div className="split-pane stagger-item" style={{ '--i': 1, gridTemplateColumns: '360px 1fr' }}>
        {/* Left Pane: Rule Master List */}
        <div className="card" style={{ padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', height: '640px' }}>
          <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', background: 'var(--bg-surface)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.6875rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
              Available Rules ({filteredTemplates.length})
            </span>
          </div>

          <div style={{ flex: 1, overflowY: 'auto' }}>
            {filteredTemplates.length === 0 ? (
              <div style={{ padding: 28, textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.8125rem' }}>
                No rules matched the search criteria.
              </div>
            ) : (
              filteredTemplates.map((t, idx) => {
                const isSelected = selectedTemplates.includes(t.id);
                const isActive = activeTemplate?.id === t.id;
                return (
                  <div
                    key={t.id}
                    onClick={() => setActiveTemplate(t)}
                    style={{
                      display: 'flex', alignItems: 'flex-start', gap: 10,
                      padding: '12px 14px',
                      borderBottom: '1px solid var(--border-subtle)',
                      background: isActive ? 'linear-gradient(90deg, rgba(16, 185, 129, 0.1) 0%, rgba(255, 255, 255, 0.02) 100%)' : 'transparent',
                      cursor: 'pointer',
                      transition: 'all 120ms ease',
                      borderLeft: isActive ? '3px solid #10b981' : '3px solid transparent',
                      boxShadow: isActive ? 'inset 0 0 20px -5px rgba(16, 185, 129, 0.15)' : 'none',
                    }}
                    onMouseEnter={(e) => { if (!isActive) e.currentTarget.style.background = 'rgba(255, 255, 255, 0.03)'; }}
                    onMouseLeave={(e) => { if (!isActive) e.currentTarget.style.background = 'transparent'; }}
                  >
                    {/* Checkbox */}
                    <div
                      onClick={(e) => toggleTemplateSelection(t.id, e)}
                      style={{
                        width: 17, height: 17, borderRadius: 4,
                        border: isSelected ? 'none' : '1px solid var(--border-strong)',
                        background: isSelected ? '#10b981' : 'transparent',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        color: '#09090b', flexShrink: 0, marginTop: 2, cursor: 'pointer',
                        transition: 'transform 100ms ease',
                        boxShadow: isSelected ? '0 0 8px rgba(16, 185, 129, 0.4)' : 'none',
                      }}
                      className="hover-lift"
                    >
                      {isSelected && <Check size={12} strokeWidth={3} aria-hidden="true" />}
                    </div>

                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p style={{
                        fontSize: '0.8125rem', fontWeight: isActive ? 600 : 500,
                        color: isActive ? '#ffffff' : 'var(--text-primary)',
                        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                      }}>
                        {t.displayName || t.name}
                      </p>
                      <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                        <span className="chip" style={{ fontSize: '0.625rem', padding: '1px 5px' }}>{t.category}</span>
                        <span className={`badge ${t.severity === 'CRITICAL' ? 'badge-danger' : 'badge-warning'}`} style={{ fontSize: '0.625rem', padding: '1px 5px' }}>
                          {t.severity}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Pane: 21st.dev AST & Diff Inspector */}
        {activeTemplate ? (
          <div key={activeTemplate.id} className="card transition-page" style={{ display: 'flex', flexDirection: 'column', gap: 20, overflowY: 'auto', height: '640px', borderTop: '1px solid rgba(255, 255, 255, 0.18)' }}>
            {/* Header & Meta */}
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 14 }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                  <span className="chip chip-code">{activeTemplate.language || 'Multi-language'}</span>
                  <span className={`badge ${activeTemplate.severity === 'CRITICAL' ? 'badge-danger' : 'badge-warning'}`}>
                    {activeTemplate.severity}
                  </span>
                  <span className="chip">{activeTemplate.category}</span>
                </div>
                <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-bright)' }}>
                  {activeTemplate.displayName || activeTemplate.name}
                </h2>
              </div>
              <button
                className={`btn btn-sm hover-lift ${isCurrentSelected ? 'btn-secondary' : 'btn-primary'}`}
                onClick={() => toggleTemplateSelection(activeTemplate.id)}
              >
                {isCurrentSelected ? <Check size={13} aria-hidden="true" /> : <Plus size={13} aria-hidden="true" />}
                <span>{isCurrentSelected ? 'Selected for Import' : 'Select for Import'}</span>
              </button>
            </div>

            {/* Description */}
            <div>
              <p style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                {activeTemplate.description}
              </p>
            </div>

            {/* 21st.dev AI Diff Viewer (Before vs After) */}
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                <p style={{ fontSize: '0.6875rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  Live Violation & Patch Preview
                </p>
                <span className="mono" style={{ fontSize: '0.6875rem', color: 'var(--text-muted)' }}>{sampleDiff.file}</span>
              </div>
              <div className="diff-container hover-lift">
                <div className="diff-header">
                  <span>Code Diff Inspector</span>
                  <span>Unified Mode</span>
                </div>
                <div className="diff-line diff-line-removed">
                  <span className="diff-line-number">13</span>
                  <code>{sampleDiff.before}</code>
                </div>
                <div className="diff-line diff-line-added">
                  <span className="diff-line-number">13</span>
                  <code>{sampleDiff.after}</code>
                </div>
              </div>
            </div>

            {/* Tree-sitter S-Expression AST Query */}
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                <p style={{ fontSize: '0.6875rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  Tree-sitter AST S-Expression
                </p>
                <button
                  className="btn btn-ghost btn-sm hover-lift"
                  onClick={handleCopyQuery}
                  style={{ height: 22, fontSize: '0.6875rem', padding: '0 6px' }}
                >
                  {copiedQuery ? <Check size={11} color="var(--success)" /> : <Copy size={11} />}
                  <span>{copiedQuery ? 'Copied' : 'Copy AST'}</span>
                </button>
              </div>
              <div className="diff-container hover-lift">
                <div style={{ padding: '14px 16px', background: '#090909', color: '#d4d4d8', fontSize: '0.75rem', lineHeight: 1.6 }}>
                  <code>
                    {activeTemplate.treeSitterQuery || `(program\n  (statement_block\n    pattern: ("${activeTemplate.name}") @violation))`}
                  </code>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
            Select a rule from the left panel to inspect its AST query and live code diff.
          </div>
        )}
      </div>

      {/* Floating Action Dock */}
      {selectedTemplates.length > 0 && (
        <div
          className="floating-dock"
          style={{
            position: 'fixed', bottom: 24, left: '50%', transform: 'translateX(-50%)',
            padding: '10px 20px', borderRadius: 'var(--radius-xl)',
            background: '#18181b', border: '1px solid rgba(255, 255, 255, 0.18)',
            boxShadow: '0 12px 40px rgba(0, 0, 0, 0.8), 0 0 24px rgba(16, 185, 129, 0.2)',
            display: 'flex', alignItems: 'center', gap: 16,
            zIndex: 100, backdropFilter: 'blur(12px)',
          }}
        >
          <span className="badge badge-brand" style={{ background: 'rgba(16, 185, 129, 0.2)', color: '#34d399', borderColor: 'rgba(16, 185, 129, 0.4)' }}>
            {selectedTemplates.length} rules selected
          </span>
          <button className="btn btn-ghost btn-sm hover-lift" onClick={() => setSelectedTemplates([])}>Clear</button>
          <button className="btn btn-primary btn-sm hover-lift" onClick={handleApplySelected}>
            <span>Import to Repository</span>
            <ArrowRight size={13} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
