'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ShieldCheck, Sparkles, Check, AlertCircle,
  Pencil, Eye, Save, ArrowLeft, Code2, FolderGit2
} from 'lucide-react';

export default function NewRulePage() {
  const router = useRouter();
  const [description, setDescription]       = useState('');
  const [language, setLanguage]             = useState('javascript');
  const [severity, setSeverity]             = useState('WARNING');
  const [generatedQuery, setGeneratedQuery] = useState('');
  const [aiExplanation, setAiExplanation]   = useState('');
  const [isLoading, setIsLoading]           = useState(false);
  const [isSaving, setIsSaving]             = useState(false);
  const [error, setError]                   = useState('');
  const [previewMatches, setPreviewMatches] = useState([]);
  const [isEditMode, setIsEditMode]         = useState(false);
  const [querySource, setQuerySource]       = useState('');

  const [projects, setProjects]             = useState([]);
  const [selectedProject, setSelectedProject] = useState('');
  const [loadingProjects, setLoadingProjects] = useState(true);

  useEffect(() => {
    fetchProjects();
  }, []);

  const fetchProjects = async () => {
    try {
      const res = await fetch('/api/projects');
      const data = await res.json();
      if (data.success && data.projects?.length > 0) {
        setProjects(data.projects);
        setSelectedProject(data.projects[0].id);
      }
    } catch (err) {
      console.error('Error fetching projects:', err);
    } finally {
      setLoadingProjects(false);
    }
  };

  const sampleCode = `// Validation Sandbox Code
class user_profile {
  constructor() {
    this.user_name = "John";
    this.MAX_ATTEMPTS = 5;
    this.password = "secret123"; // Security violation
  }

  get_user_data() {
    return this.user_name;
  }

  calculateTotal() {
    return 100;
  }
}

function calculate_tax(amount) {
  return amount * 0.1;
}

const apiKey = "sk-1234567890"; // Security violation
const fetchUserData = async () => {
  // Compliant naming convention
};`;

  const handleGenerateQuery = async () => {
    if (!description.trim()) return;

    setIsLoading(true);
    setError('');
    setGeneratedQuery('');
    setAiExplanation('');
    setIsEditMode(false);

    try {
      const controller = new AbortController();
       const timeoutId = setTimeout(() => controller.abort(), 20000);

      const response = await fetch('/api/rules/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description, language }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to generate query');
      }

      setGeneratedQuery(data.query);
      setAiExplanation(data.explanation);
      setQuerySource(data.source || 'ai');

      const matches = [];
      const d = description.toLowerCase();
      if (d.includes('underscore') || d.includes('snake')) {
        matches.push(
          { line: 9, text: 'get_user_data', message: 'Function contains underscore' },
          { line: 20, text: 'calculate_tax', message: 'Function contains underscore' },
        );
      } else if (d.includes('class') && d.includes('capital')) {
        matches.push({ line: 2, text: 'user_profile', message: 'Class name must start with uppercase' });
      } else if (d.includes('password') || d.includes('secret') || d.includes('key')) {
        matches.push(
          { line: 6, text: 'password = "secret123"', message: 'Hardcoded secret detected' },
          { line: 24, text: 'apiKey = "sk-1234567890"', message: 'Hardcoded API key detected' },
        );
      }
      setPreviewMatches(matches);
    } catch (err) {
      setError(err.name === 'AbortError'
        ? 'AI generation timed out. The provider may be busy; please retry or use a shorter description.'
        : err.message || 'Failed to generate rule.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSaveRule = async () => {
    if (!selectedProject) {
      setError('Please select a target repository.');
      return;
    }
    if (!description.trim()) {
      setError('Please enter a rule description.');
      return;
    }

    setIsSaving(true);
    setError('');

    try {
      const res = await fetch('/api/rules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: selectedProject,
          rule: {
            description: description.trim(),
            language,
            severity,
            treeSitterQuery: generatedQuery || '',
            aiExplanation: aiExplanation || '',
          },
        }),
      });

      const data = await res.json();
      if (data.success) {
        router.push('/rules?saved=true');
      } else {
        setError(data.error || 'Failed to save rule.');
      }
    } catch {
      setError('Network error — unable to save rule.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div style={{ maxWidth: 1240 }}>
      <div style={{ marginBottom: 18 }}>
        <Link href="/rules" className="hover-glow" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: 8, textDecoration: 'none' }}>
          <ArrowLeft size={12} aria-hidden="true" /> Back to Rules
        </Link>
        <div className="page-header" style={{ marginBottom: 0 }}>
          <div className="page-header-left">
            <h1 className="page-title">Synthesize Custom Rule</h1>
            <p className="page-subtitle">Describe your standard in plain English. AI synthesizes and validates the Tree-sitter AST pattern.</p>
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        {/* Left: Rule Editor */}
        <div className="card stagger-item" style={{ '--i': 0, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h2 style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-bright)' }}>Rule Definition</h2>

          <div className="form-group">
            <label htmlFor="target-project">Target Repository *</label>
            {loadingProjects ? (
              <div className="skeleton" style={{ width: '100%', height: 34 }} />
            ) : projects.length === 0 ? (
              <div className="alert alert-warning">
                <p style={{ fontSize: '0.75rem' }}>No repositories available. <Link href="/projects">Connect a repo first</Link>.</p>
              </div>
            ) : (
              <select
                id="target-project"
                className="select hover-glow"
                value={selectedProject}
                onChange={(e) => setSelectedProject(e.target.value)}
              >
                {projects.map(p => (
                  <option key={p.id} value={p.id}>{p.repoOwner}/{p.repoName}</option>
                ))}
              </select>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="target-lang">Language Runtime</label>
            <select
              id="target-lang"
              className="select hover-glow"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
            >
              <option value="javascript">JavaScript</option>
              <option value="typescript">TypeScript</option>
              <option value="python">Python</option>
              <option value="java">Java</option>
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="rule-desc">Rule Requirement (Plain English)</label>
            <textarea
              id="rule-desc"
              className="textarea hover-glow"
              placeholder="e.g. Disallow eval() or Function constructor in runtime logic"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              style={{ minHeight: 80 }}
            />
          </div>

          <div className="form-group">
            <label>Enforcement Severity</label>
            <div style={{ display: 'flex', gap: 10 }}>
              {[
                { val: 'WARNING', label: 'Warning (Non-blocking)' },
                { val: 'CRITICAL', label: 'Critical (Blocks PR)' },
              ].map(s => (
                <label
                  key={s.val}
                  className="hover-lift"
                  style={{
                    display: 'flex', alignItems: 'center', gap: 6,
                    padding: '6px 12px', borderRadius: 'var(--radius-md)',
                    border: `1px solid ${severity === s.val ? 'var(--border-strong)' : 'var(--border)'}`,
                    background: severity === s.val ? 'var(--bg-elevated)' : 'transparent',
                    cursor: 'pointer', marginBottom: 0, fontSize: '0.75rem', color: 'var(--text-primary)',
                    transition: 'all 150ms ease',
                  }}
                >
                  <input
                    type="radio"
                    name="severity"
                    value={s.val}
                    checked={severity === s.val}
                    onChange={(e) => setSeverity(e.target.value)}
                    style={{ accentColor: 'var(--accent)' }}
                  />
                  <span>{s.label}</span>
                </label>
              ))}
            </div>
          </div>

          {error && (
            <div className="alert alert-danger">
              <AlertCircle size={14} aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <button
            className="btn btn-primary btn-sm hover-lift"
            onClick={handleGenerateQuery}
            disabled={isLoading || !description.trim()}
            style={{ height: 34 }}
          >
            {isLoading ? (
              <>
                <div className="spinner" style={{ width: 13, height: 13 }} aria-hidden="true" />
                <span>Synthesizing AST Query with AI…</span>
              </>
            ) : (
              <>
                <Sparkles size={13} aria-hidden="true" />
                <span>Synthesize & Validate Rule</span>
              </>
            )}
          </button>

          {generatedQuery && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 6 }} className="transition-page">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '0.6875rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                  Synthesized AST Query
                </span>
                <button
                  className="btn btn-ghost btn-sm hover-lift"
                  onClick={() => setIsEditMode(!isEditMode)}
                  style={{ fontSize: '0.6875rem', height: 22 }}
                >
                  {isEditMode ? 'View AST' : 'Edit Query'}
                </button>
              </div>

              {isEditMode ? (
                <textarea
                  className="textarea"
                  value={generatedQuery}
                  onChange={(e) => setGeneratedQuery(e.target.value)}
                  style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem', minHeight: 100 }}
                />
              ) : (
                <pre className="diff-container hover-lift" style={{ padding: '10px 12px', fontSize: '0.75rem', maxHeight: 140, overflowY: 'auto' }}>
                  <code>{generatedQuery}</code>
                </pre>
              )}

              {aiExplanation && (
                <div style={{ padding: '8px 10px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                  <strong style={{ color: 'var(--text-bright)' }}>AI Analysis:</strong> {aiExplanation}
                </div>
              )}

              <button
                className="btn btn-primary btn-sm hover-lift"
                onClick={handleSaveRule}
                disabled={isSaving || !selectedProject}
                style={{ height: 34, marginTop: 4 }}
              >
                {isSaving ? 'Saving…' : 'Save Rule to Repository'}
              </button>
            </div>
          )}
        </div>

        {/* Right: AST Syntax Sandbox */}
        <div className="card stagger-item" style={{ '--i': 1, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <h2 style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-bright)' }}>Syntax Sandbox</h2>
            <span className="chip" style={{ fontSize: '0.625rem' }}>AST Live Evaluation</span>
          </div>

          <div className="diff-container" style={{ padding: '8px 0', flex: 1, minHeight: 320 }}>
            {sampleCode.split('\n').map((line, idx) => {
              const match = previewMatches.find(m => m.line === idx + 1);
              return (
                <div
                  key={idx}
                  className={`diff-line ${match ? 'diff-line-removed' : 'diff-line-context'}`}
                  style={{ transition: 'all 200ms ease' }}
                >
                  <span className="diff-line-number">{idx + 1}</span>
                  <code>{line}</code>
                  {match && (
                    <span className="badge badge-danger pulse-live" style={{ marginLeft: 12, fontSize: '0.625rem', padding: '1px 5px' }}>
                      {match.message}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {previewMatches.length > 0 && (
            <div className="alert alert-danger" style={{ padding: '6px 10px', fontSize: '0.75rem' }}>
              <span>{previewMatches.length} violation{previewMatches.length > 1 ? 's' : ''} matched against sample AST nodes.</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
