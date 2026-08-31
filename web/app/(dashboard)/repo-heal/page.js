'use client';

import { useState, useRef, useEffect } from 'react';
import {
  Wrench, Play, CheckCircle2, XCircle, Clock,
  GitBranch, ExternalLink, Terminal, ShieldAlert,
  Sparkles, Check, AlertCircle, RefreshCw, Cpu,
  Layers, CheckCheck, Copy
} from 'lucide-react';

const BUG_TYPE_MAP = {
  LINTING:     { cls: 'badge-warning', label: 'LINTING' },
  SYNTAX:      { cls: 'badge-danger',  label: 'SYNTAX' },
  LOGIC:       { cls: 'badge-brand',   label: 'LOGIC' },
  TYPE_ERROR:  { cls: 'badge-danger',  label: 'TYPE_ERROR' },
  IMPORT:      { cls: 'badge-info',    label: 'IMPORT' },
  INDENTATION: { cls: 'badge-success', label: 'INDENT' },
};

const STATUS_MAP = {
  PASSED:    { cls: 'badge-success', label: 'Passed',    dot: '#10b981' },
  FAILED:    { cls: 'badge-danger',  label: 'Failed',    dot: '#f43f5e' },
  PENDING:   { cls: 'badge-warning', label: 'Pending',   dot: '#f59e0b' },
  RUNNING:   { cls: 'badge-info',    label: 'Running',   dot: '#38bdf8' },
  NO_CI:     { cls: 'badge-neutral', label: 'No CI',     dot: '#71717a' },
  SKIPPED:   { cls: 'badge-neutral', label: 'Skipped',   dot: '#71717a' },
  RETRYING:  { cls: 'badge-warning', label: 'Retrying',  dot: '#f59e0b' },
};

function formatTime(ms) {
  if (!ms) return '—';
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const remSec = seconds % 60;
  if (minutes === 0) return `${seconds}s`;
  return `${minutes}m ${remSec}s`;
}

const PIPELINE_STEPS = [
  { id: 'detect', step: '01', title: 'Detect Issues', desc: 'Syntax & AST failures', icon: ShieldAlert, matchStages: ['detecting', 'analyzing', 'ast_scan'] },
  { id: 'patch',  step: '02', title: 'Synthesize Patch', desc: 'AI targeted repair', icon: Sparkles, matchStages: ['patching', 'synthesizing', 'generating'] },
  { id: 'verify', step: '03', title: 'Sandbox Verify', desc: 'Docker test suite', icon: Cpu, matchStages: ['verifying', 'testing', 'docker', 'sandbox'] },
  { id: 'pr',     step: '04', title: 'Submit PR', desc: 'Verified patch branch', icon: GitBranch, matchStages: ['submitting', 'pr', 'complete', 'done', 'result'] },
];

export default function RepoHealPage() {
  const [repoUrl, setRepoUrl]       = useState('');
  const [teamName, setTeamName]     = useState('');
  const [leaderName, setLeaderName] = useState('');

  const [isRunning, setIsRunning]       = useState(false);
  const [currentStage, setCurrentStage] = useState('');
  const [progressLogs, setProgressLogs] = useState([]);
  const [results, setResults]           = useState(null);
  const [error, setError]               = useState(null);
  const [copiedBranch, setCopiedBranch] = useState(false);

  const logsEndRef = useRef(null);

  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [progressLogs]);

  const handleRunAgent = async () => {
    if (!repoUrl || !teamName || !leaderName) {
      setError('Please fill in all required fields.');
      return;
    }

    setIsRunning(true);
    setError(null);
    setResults(null);
    setProgressLogs([]);
    setCurrentStage('Starting agent...');

    try {
      const response = await fetch('/api/repo-heal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          repo_url: repoUrl,
          team_name: teamName,
          leader_name: leaderName,
        }),
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || 'Failed to start healing agent.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const event = JSON.parse(line.substring(6));
              if (event.stage === 'result') {
                setResults(event.results);
                setCurrentStage('Complete');
              } else if (event.stage === 'error') {
                setError(event.message);
                if (event.results) setResults(event.results);
                setCurrentStage('Error');
              } else {
                setCurrentStage(event.stage);
                setProgressLogs((prev) => [...prev, {
                  time: new Date(event.timestamp).toLocaleTimeString(),
                  stage: event.stage,
                  message: event.message || '',
                }]);
              }
            } catch (e) {
              // skip malformed stream chunks
            }
          }
        }
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setIsRunning(false);
    }
  };

  const calculateScore = (res) => {
    if (!res) return { base: 100, speedBonus: 0, efficiencyPenalty: 0, final: 100 };
    const base = 100;
    const executionMinutes = res.execution_time / 60000;
    const speedBonus = executionMinutes < 3 ? Math.round((3 - executionMinutes) * 10) : 0;
    const unfixed = res.total_failures_detected - res.total_fixes_applied;
    const efficiencyPenalty = unfixed * 5 + res.retry_count * 3;
    const final = Math.max(0, Math.min(100, base + speedBonus - efficiencyPenalty));
    return { base, speedBonus, efficiencyPenalty: -efficiencyPenalty, final };
  };

  const score = calculateScore(results);
  const branchName = (teamName && leaderName)
    ? `${teamName.toUpperCase().replace(/[^A-Z0-9\s]/g, '').replace(/\s+/g, '_')}_${leaderName.toUpperCase().replace(/[^A-Z0-9\s]/g, '').replace(/\s+/g, '_')}_AI_Fix`
    : null;

  const handleCopyBranch = () => {
    if (!branchName) return;
    navigator.clipboard.writeText(branchName);
    setCopiedBranch(true);
    setTimeout(() => setCopiedBranch(false), 2000);
  };

  return (
    <div style={{ maxWidth: 1240 }}>
      {/* Header */}
      <div className="page-header">
        <div className="page-header-left">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h1 className="page-title">Autonomous Repo Heal</h1>
            <span className="badge badge-brand" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'rgba(56, 189, 248, 0.12)', color: '#7dd3fc', borderColor: 'rgba(56, 189, 248, 0.3)' }}>
              {isRunning && <span className="badge-dot pulse-dot" style={{ background: '#38bdf8', width: 6, height: 6 }} aria-hidden="true" />}
              AGENT RUNTIME
            </span>
          </div>
          <p className="page-subtitle">Autonomous agent that clones repos, detects syntax/logic bugs, tests fixes in sandbox, and creates verified PRs.</p>
        </div>
      </div>

      {/* Pipeline Stepper (21st.dev Track Stepper) */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(4, 1fr)',
        gap: 12,
        marginBottom: 24,
      }}>
        {PIPELINE_STEPS.map((s, idx) => {
          const Icon = s.icon;
          const stageLower = (currentStage || '').toLowerCase();
          const isActive = isRunning && s.matchStages.some(m => stageLower.includes(m));
          const isComplete = results && (idx < 3 || currentStage === 'Complete');

          return (
            <div
              key={idx}
              className={`card card-sm stagger-item hover-lift ${isActive ? 'pulse-live' : ''}`}
              style={{
                '--i': idx,
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: '12px 14px',
                borderColor: isComplete ? 'var(--success-border)' : isActive ? 'var(--border-strong)' : 'var(--border)',
                background: isComplete ? 'linear-gradient(180deg, rgba(16, 185, 129, 0.08) 0%, rgba(16, 185, 129, 0.02) 100%), var(--bg-card)' : isActive ? 'var(--bg-elevated)' : 'var(--bg-card)',
                boxShadow: isComplete ? '0 0 16px rgba(16, 185, 129, 0.15)' : isActive ? '0 0 16px rgba(56, 189, 248, 0.15)' : 'none',
              }}
            >
              <div style={{
                width: 32, height: 32, borderRadius: 'var(--radius-md)',
                background: isComplete ? 'var(--success-muted)' : isActive ? 'rgba(56, 189, 248, 0.15)' : 'var(--bg-elevated)',
                border: `1px solid ${isComplete ? 'var(--success-border)' : isActive ? 'rgba(56, 189, 248, 0.3)' : 'var(--border)'}`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: isComplete ? '#34d399' : isActive ? '#7dd3fc' : 'var(--text-secondary)',
                flexShrink: 0,
                transition: 'all 200ms ease',
              }}>
                {isComplete ? (
                  <Check size={16} strokeWidth={2.5} aria-hidden="true" />
                ) : (
                  <Icon size={16} aria-hidden="true" />
                )}
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: '0.625rem', fontFamily: 'var(--font-mono)', color: isComplete ? '#34d399' : 'var(--text-muted)' }}>{s.step}</span>
                  <p style={{ fontSize: '0.8125rem', fontWeight: 600, color: isComplete ? '#ffffff' : 'var(--text-primary)' }}>{s.title}</p>
                </div>
                <p style={{ fontSize: '0.6875rem', color: isComplete ? '#34d399' : isActive ? '#7dd3fc' : 'var(--text-muted)' }}>
                  {isComplete ? 'Completed' : isActive ? 'In Progress…' : s.desc}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Input Parameters Form */}
      <div className="card stagger-item hover-lift" style={{ '--i': 2, marginBottom: 24, borderTop: '1px solid rgba(255, 255, 255, 0.16)' }}>
        <h2 style={{ fontSize: '0.9375rem', fontWeight: 600, color: 'var(--text-bright)', marginBottom: 16 }}>
          Agent Parameters
        </h2>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14, marginBottom: 16 }}>
          <div className="form-group">
            <label htmlFor="repo-url">Repository URL *</label>
            <input
              id="repo-url"
              className="input hover-glow"
              type="text"
              value={repoUrl}
              onChange={(e) => setRepoUrl(e.target.value)}
              placeholder="https://github.com/owner/repo"
              disabled={isRunning}
            />
          </div>
          <div className="form-group">
            <label htmlFor="team-name">Team Name *</label>
            <input
              id="team-name"
              className="input hover-glow"
              type="text"
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
              placeholder="e.g. Core Platform"
              disabled={isRunning}
            />
          </div>
          <div className="form-group">
            <label htmlFor="leader-name">Team Leader *</label>
            <input
              id="leader-name"
              className="input hover-glow"
              type="text"
              value={leaderName}
              onChange={(e) => setLeaderName(e.target.value)}
              placeholder="e.g. Alex Smith"
              disabled={isRunning}
            />
          </div>
        </div>

        {branchName && (
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '8px 14px', background: 'var(--bg-surface)',
            borderRadius: 'var(--radius-md)', border: '1px solid var(--border)',
            marginBottom: 16, fontSize: '0.75rem',
            animation: 'fadeInUp 200ms ease',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <GitBranch size={14} color="var(--accent)" aria-hidden="true" />
              <span style={{ color: 'var(--text-muted)' }}>Target Fix Branch:</span>
              <code className="mono" style={{ color: '#34d399', fontWeight: 600 }}>{branchName}</code>
            </div>
            <button
              className="btn btn-ghost btn-sm hover-lift"
              onClick={handleCopyBranch}
              style={{ height: 24, fontSize: '0.6875rem', padding: '0 8px' }}
            >
              {copiedBranch ? <Check size={11} color="var(--success)" /> : <Copy size={11} />}
              <span>{copiedBranch ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        )}

        {error && (
          <div className="alert alert-danger" style={{ marginBottom: 16 }} role="alert">
            <AlertCircle size={15} aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <button
          className="btn btn-primary btn-sm hover-lift"
          onClick={handleRunAgent}
          disabled={isRunning || !repoUrl || !teamName || !leaderName}
          style={{ height: 36, padding: '0 18px', fontSize: '0.8125rem' }}
        >
          {isRunning ? (
            <>
              <div className="spinner" style={{ width: 14, height: 14 }} aria-hidden="true" />
              <span>Running Agent ({currentStage})…</span>
            </>
          ) : (
            <>
              <Play size={14} aria-hidden="true" />
              <span>Launch Autonomous Heal</span>
            </>
          )}
        </button>
      </div>

      {/* Terminal Live Event Stream (21st.dev Glass Terminal Style) */}
      {progressLogs.length > 0 && (
        <div className="card stagger-item" style={{ '--i': 3, padding: 0, overflow: 'hidden', marginBottom: 24, boxShadow: '0 8px 32px rgba(0, 0, 0, 0.6)' }}>
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '10px 16px', background: '#111111', borderBottom: '1px solid var(--border)',
          }}>
            {/* macOS Window Controls */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#f43f5e', opacity: 0.8 }} />
              <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#f59e0b', opacity: 0.8 }} />
              <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#10b981', opacity: 0.8 }} />
              <span style={{ marginLeft: 8, fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)' }}>execution-agent.log</span>
            </div>
            {isRunning && (
              <span className="badge badge-info pulse-live" style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: 'rgba(56, 189, 248, 0.12)' }}>
                <span className="badge-dot" style={{ background: '#38bdf8' }} aria-hidden="true" />
                {currentStage}
              </span>
            )}
          </div>
          <div style={{
            background: '#070707', padding: '14px 16px',
            maxHeight: 260, overflowY: 'auto',
            fontFamily: 'var(--font-mono)', fontSize: '0.75rem', lineHeight: 1.6,
          }}>
            {progressLogs.map((log, i) => (
              <div key={i} style={{ display: 'flex', gap: 10, marginBottom: 3, animation: 'fadeInUp 150ms ease' }}>
                <span style={{ color: '#52525b', flexShrink: 0 }}>[{log.time}]</span>
                <span style={{ color: '#38bdf8', flexShrink: 0, fontWeight: 600 }}>[{log.stage}]</span>
                <span style={{ color: '#e4e4e7' }}>{log.message}</span>
              </div>
            ))}
            {isRunning && (
              <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
                <span className="terminal-cursor" style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>Agent active</span>
              </div>
            )}
            <div ref={logsEndRef} />
          </div>
        </div>
      )}

      {/* Results & 21st.dev Code Diff Section */}
      {results && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }} className="transition-page">
          {/* Summary & Score Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            {/* Run Summary */}
            <div className="card hover-lift" style={{ borderTop: '1px solid rgba(255, 255, 255, 0.18)' }}>
              <h3 style={{ fontSize: '0.9375rem', fontWeight: 600, color: 'var(--text-bright)', marginBottom: 14 }}>
                Execution Summary
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                {[
                  { label: 'Repository', value: results.repo?.split('/').slice(-2).join('/') },
                  { label: 'Branch Created', value: results.branch_created, mono: true },
                  { label: 'Failures Detected', value: results.total_failures_detected, color: 'var(--danger)' },
                  { label: 'Fixes Applied', value: results.total_fixes_applied, color: '#34d399' },
                  { label: 'Execution Time', value: formatTime(results.execution_time) },
                  {
                    label: 'CI Verification',
                    custom: (() => {
                      const st = STATUS_MAP[results.final_ci_status] || STATUS_MAP.PENDING;
                      return (
                        <span className={`badge ${st.cls}`}>
                          <span className="badge-dot" style={{ background: st.dot }} aria-hidden="true" />
                          {st.label}
                        </span>
                      );
                    })(),
                  },
                ].map((item, idx) => (
                  <div key={idx} style={{ padding: '10px 12px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)' }}>
                    <p style={{ fontSize: '0.625rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>{item.label}</p>
                    {item.custom ? item.custom : (
                      <p style={{ fontSize: '0.8125rem', fontWeight: 600, color: item.color || 'var(--text-bright)', fontFamily: item.mono ? 'var(--font-mono)' : undefined, marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {item.value || '—'}
                      </p>
                    )}
                  </div>
                ))}
              </div>

              {results.pr_url && (
                <div style={{ marginTop: 16 }}>
                  <a
                    href={results.pr_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-primary btn-sm hover-lift"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                  >
                    <ExternalLink size={12} aria-hidden="true" />
                    <span>View Pull Request on GitHub</span>
                  </a>
                </div>
              )}
            </div>

            {/* Score Breakdown */}
            <div className="card hover-lift" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', borderTop: '1px solid rgba(255, 255, 255, 0.18)' }}>
              <h3 style={{ fontSize: '0.9375rem', fontWeight: 600, color: 'var(--text-bright)', marginBottom: 8 }}>
                Agent Efficiency Score
              </h3>

              <div style={{ textAlign: 'center', margin: '8px 0' }}>
                <div style={{
                  fontSize: '3rem', fontWeight: 800, letterSpacing: '-0.03em',
                  color: score.final >= 80 ? '#34d399' : score.final >= 50 ? '#fbbf24' : '#fb7185',
                  lineHeight: 1,
                  textShadow: score.final >= 80 ? '0 0 20px rgba(16, 185, 129, 0.4)' : 'none',
                  animation: 'fadeInScale 400ms ease both',
                }}>
                  {score.final}
                </div>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 4 }}>points out of 100</p>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '12px 14px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Base Score</span>
                  <span style={{ color: 'var(--text-bright)', fontWeight: 600 }}>{score.base}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Speed Bonus (&lt;3m)</span>
                  <span style={{ color: '#34d399', fontWeight: 600 }}>{score.speedBonus > 0 ? `+${score.speedBonus}` : '0'}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Unfixed / Retry Penalty</span>
                  <span style={{ color: '#fb7185', fontWeight: 600 }}>{score.efficiencyPenalty}</span>
                </div>
                <div style={{ borderTop: '1px solid var(--border)', paddingTop: 6, display: 'flex', justifyContent: 'space-between', fontSize: '0.8125rem' }}>
                  <span style={{ color: 'var(--text-bright)', fontWeight: 600 }}>Final Score</span>
                  <span style={{ color: 'var(--text-bright)', fontWeight: 700 }}>{score.final}</span>
                </div>
              </div>
            </div>
          </div>

          {/* 21st.dev AI Code Diff Card for Applied Fixes */}
          {results.fixes && results.fixes.length > 0 && (
            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
              <div style={{ padding: '12px 18px', borderBottom: '1px solid var(--border)', background: 'var(--bg-surface)' }}>
                <h3 style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-bright)' }}>
                  Patches Applied ({results.fixes.length})
                </h3>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 16 }}>
                {results.fixes.map((fix, idx) => {
                  const b = BUG_TYPE_MAP[fix.bug_type] || { cls: 'badge-neutral', label: fix.bug_type };
                  return (
                    <div key={idx} className="diff-container stagger-item hover-lift" style={{ '--i': idx }}>
                      <div className="diff-header">
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span className="mono">{fix.file}:{fix.line}</span>
                          <span className={`badge ${b.cls}`}>{b.label}</span>
                        </div>
                        <span className="badge badge-success">{fix.status}</span>
                      </div>
                      <div className="diff-line diff-line-removed">
                        <span className="diff-line-number">{fix.line}</span>
                        <code>// Detected AST Failure: {fix.bug_type}</code>
                      </div>
                      <div className="diff-line diff-line-added">
                        <span className="diff-line-number">{fix.line}</span>
                        <code>{fix.commitMessage || '// Patched and verified in Docker sandbox'}</code>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
