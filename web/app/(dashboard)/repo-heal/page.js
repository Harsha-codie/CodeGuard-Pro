'use client';

import { useState, useRef, useEffect, useMemo } from 'react';
import {
  Wrench, Play, CheckCircle2, XCircle, Clock,
  GitBranch, ExternalLink, Terminal, ShieldAlert,
  Sparkles, Check, AlertCircle, RefreshCw, Cpu,
  Layers, CheckCheck, Copy, Filter, Search, ChevronDown, ChevronRight,
  AlertTriangle, Info, Shield, ArrowUpRight
} from 'lucide-react';
import { useRepoHeal } from '../../../lib/repo-heal-context';

const BUG_TYPE_MAP = {
  LINTING:     { cls: 'badge-warning', label: 'LINTING' },
  SYNTAX:      { cls: 'badge-danger',  label: 'SYNTAX' },
  LOGIC:       { cls: 'badge-brand',   label: 'LOGIC' },
  TYPE_ERROR:  { cls: 'badge-danger',  label: 'TYPE_ERROR' },
  IMPORT:      { cls: 'badge-info',    label: 'IMPORT' },
  INDENTATION: { cls: 'badge-success', label: 'INDENT' },
  SECURITY:    { cls: 'badge-danger',  label: 'SECURITY' },
};

const SEVERITY_MAP = {
  CRITICAL: { cls: 'badge-danger',  label: 'CRITICAL', color: '#f43f5e', bg: 'rgba(244, 63, 94, 0.12)', border: 'rgba(244, 63, 94, 0.3)' },
  WARNING:  { cls: 'badge-warning', label: 'WARNING',  color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.12)', border: 'rgba(245, 158, 11, 0.3)' },
  INFO:     { cls: 'badge-neutral', label: 'INFO',     color: '#94a3b8', bg: 'rgba(148, 163, 184, 0.12)', border: 'rgba(148, 163, 184, 0.25)' },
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
  { id: 'detect', step: '01', title: 'Detect Issues', desc: 'Syntax & AST scan', icon: ShieldAlert, matchStages: ['detect', 'analyze', 'ast', 'clone', 'test', 'start'] },
  { id: 'patch',  step: '02', title: 'Synthesize Patch', desc: 'AI targeted repair', icon: Sparkles, matchStages: ['patch', 'synthesize', 'generate', 'fix'] },
  { id: 'verify', step: '03', title: 'Sandbox Verify', desc: 'Docker test suite', icon: Cpu, matchStages: ['verify', 'test', 'docker', 'sandbox', 'monitor_ci', 'apply_commit', 'commit'] },
  { id: 'pr',     step: '04', title: 'Submit PR', desc: 'Verified patch branch', icon: GitBranch, matchStages: ['submit', 'pr', 'complete', 'done', 'result', 'push_branch', 'update_pr', 'branch'] },
];

export default function RepoHealPage() {
  const {
    repoUrl,
    setRepoUrl,
    teamName,
    setTeamName,
    leaderName,
    setLeaderName,
    isRunning,
    currentStage,
    progressLogs,
    results,
    error,
    startHeal,
    cancelHeal,
    resetHeal,
  } = useRepoHeal();

  const [copiedBranch, setCopiedBranch] = useState(false);
  const [issueFilterSeverity, setIssueFilterSeverity] = useState('ALL');
  const [issueFilterType, setIssueFilterType] = useState('ALL');
  const [issueSearch, setIssueSearch] = useState('');
  const [isIssuesExpanded, setIsIssuesExpanded] = useState(true);

  const logsEndRef = useRef(null);

  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [progressLogs]);

  const handleRunAgent = () => {
    startHeal();
  };

  const calculateScore = (res) => {
    if (!res) return { base: 100, speedBonus: 0, efficiencyPenalty: 0, final: 100 };
    const base = 100;
    const executionMinutes = (res.execution_time || 0) / 60000;
    const speedBonus = executionMinutes < 3 && executionMinutes > 0 ? Math.round((3 - executionMinutes) * 10) : 0;
    const applied = res.total_fixes_applied ?? (res.fixes?.filter(f => f.status === 'applied' && f.commitStatus === 'committed').length || 0);
    const detected = Math.max(0, res.total_failures_detected || res.fixes?.length || 0);
    const attempted = res.fix_attempts ?? (res.fixes?.length || 0);
    const deferred = res.fix_deferred ?? Math.max(0, detected - attempted);
    const unresolvedAttempted = Math.max(0, attempted - applied);
    const commitFailures = res.commit_failures ?? (res.fixes?.filter(f => f.status === 'commit_failed').length || 0);
    const efficiencyPenalty = attempted > 0
      ? Math.min(100, unresolvedAttempted * 2 + commitFailures * 5 + (res.retry_count || 0) * 3)
      : 0;
    const final = Math.max(0, Math.min(100, base + speedBonus - efficiencyPenalty));
    return {
      base,
      speedBonus,
      efficiencyPenalty: -efficiencyPenalty,
      final,
      detected,
      applied,
      attempted,
      deferred,
      unresolvedAttempted,
      coverage: detected > 0 ? Math.round((applied / detected) * 100) : 100,
    };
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

  // Filter and search issues for the full categorized issue display
  const allIssues = useMemo(() => {
    if (!results?.issues || !Array.isArray(results.issues)) return [];
    return results.issues;
  }, [results?.issues]);

  const filteredIssues = useMemo(() => {
    return allIssues.filter((issue) => {
      const issueSev = (issue.severity || 'WARNING').toUpperCase();
      if (issueFilterSeverity !== 'ALL' && issueSev !== issueFilterSeverity) {
        return false;
      }
      const issueType = (issue.bug_type || '').toUpperCase();
      if (issueFilterType !== 'ALL' && issueType !== issueFilterType) {
        return false;
      }
      if (issueSearch.trim()) {
        const query = issueSearch.toLowerCase();
        const matchesFile = (issue.file || '').toLowerCase().includes(query);
        const matchesDesc = (issue.description || '').toLowerCase().includes(query);
        const matchesRule = (issue.rule || '').toLowerCase().includes(query);
        if (!matchesFile && !matchesDesc && !matchesRule) return false;
      }
      return true;
    });
  }, [allIssues, issueFilterSeverity, issueFilterType, issueSearch]);

  const severityCounts = useMemo(() => {
    const summarySev = results?.issue_summary?.bySeverity;
    if (summarySev) return summarySev;
    const counts = { CRITICAL: 0, WARNING: 0, INFO: 0 };
    for (const issue of allIssues) {
      const s = (issue.severity || 'WARNING').toUpperCase();
      counts[s] = (counts[s] || 0) + 1;
    }
    return counts;
  }, [results?.issue_summary, allIssues]);

  const typeCounts = useMemo(() => {
    const summaryType = results?.issue_summary?.byType;
    if (summaryType) return summaryType;
    const counts = {};
    for (const issue of allIssues) {
      const t = (issue.bug_type || 'UNKNOWN').toUpperCase();
      counts[t] = (counts[t] || 0) + 1;
    }
    return counts;
  }, [results?.issue_summary, allIssues]);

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

      {/* Background Running Notice */}
      {isRunning && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '10px 16px',
            marginBottom: 20,
            background: 'rgba(56, 189, 248, 0.08)',
            border: '1px solid rgba(56, 189, 248, 0.25)',
            borderRadius: 'var(--radius-md)',
            color: 'var(--text-bright)',
            fontSize: '0.8125rem',
            animation: 'fadeInUp 200ms ease',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="badge-dot pulse-dot" style={{ background: '#38bdf8', width: 8, height: 8 }} />
            <span>
              <strong>Background execution active:</strong> The healing pipeline runs continuously. You can switch between Rules, Dashboard, and other sections without losing progress.
            </span>
          </div>
          <button
            className="btn btn-ghost btn-sm"
            onClick={cancelHeal}
            style={{ color: '#fb7185', borderColor: 'rgba(244, 63, 94, 0.3)', height: 26, fontSize: '0.6875rem' }}
          >
            Cancel Pipeline
          </button>
        </div>
      )}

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

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {isRunning ? (
            <>
              <button
                className="btn btn-primary btn-sm"
                disabled
                style={{ height: 36, padding: '0 18px', fontSize: '0.8125rem' }}
              >
                <div className="spinner" style={{ width: 14, height: 14 }} aria-hidden="true" />
                <span>Running Agent ({currentStage || 'Active'})…</span>
              </button>
              <button
                className="btn btn-ghost btn-sm hover-lift"
                onClick={cancelHeal}
                style={{ height: 36, padding: '0 14px', fontSize: '0.8125rem', color: '#fb7185', borderColor: 'rgba(244, 63, 94, 0.3)' }}
              >
                <XCircle size={14} aria-hidden="true" />
                <span>Stop Agent</span>
              </button>
            </>
          ) : (
            <>
              <button
                className="btn btn-primary btn-sm hover-lift"
                onClick={handleRunAgent}
                disabled={!repoUrl || !teamName || !leaderName}
                style={{ height: 36, padding: '0 18px', fontSize: '0.8125rem' }}
              >
                <Play size={14} aria-hidden="true" />
                <span>Launch Autonomous Heal</span>
              </button>
              {results && (
                <button
                  className="btn btn-ghost btn-sm hover-lift"
                  onClick={resetHeal}
                  style={{ height: 36, padding: '0 14px', fontSize: '0.8125rem' }}
                  title="Clear current results and start a new run"
                >
                  <RefreshCw size={14} aria-hidden="true" />
                  <span>New Run</span>
                </button>
              )}
            </>
          )}
        </div>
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
                <span className="terminal-cursor" style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>Agent active in background</span>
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
                  { label: 'Fix Coverage', value: `${score.coverage}%`, color: score.coverage >= 80 ? '#34d399' : '#fbbf24' },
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
                        {item.value != null ? item.value : "\u2014"}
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
                  <span style={{ color: 'var(--text-secondary)' }}>Unfixed attempted / retry penalty</span>
                  <span style={{ color: '#fb7185', fontWeight: 600 }}>{score.efficiencyPenalty}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Applied / Detected</span>
                  <span style={{ color: 'var(--text-bright)', fontWeight: 600 }}>{score.applied} / {score.detected}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Attempted / Deferred</span>
                  <span style={{ color: 'var(--text-bright)', fontWeight: 600 }}>{score.attempted} / {score.deferred}</span>
                </div>
                <div style={{ borderTop: '1px solid var(--border)', paddingTop: 6, display: 'flex', justifyContent: 'space-between', fontSize: '0.8125rem' }}>
                  <span style={{ color: 'var(--text-bright)', fontWeight: 600 }}>Final Score</span>
                  <span style={{ color: 'var(--text-bright)', fontWeight: 700 }}>{score.final}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Full Categorized Issue Findings & Explorer */}
          {(results.issue_summary || allIssues.length > 0) && (
            <div className="card hover-lift" style={{ borderTop: '1px solid rgba(56, 189, 248, 0.35)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <ShieldAlert size={18} color="#38bdf8" />
                  <h3 style={{ fontSize: '0.9375rem', fontWeight: 600, color: 'var(--text-bright)' }}>
                    Detected Repository Issues ({results.issues_total || results.total_failures_detected || allIssues.length})
                  </h3>
                </div>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => setIsIssuesExpanded(!isIssuesExpanded)}
                  style={{ height: 26, fontSize: '0.6875rem', display: 'flex', alignItems: 'center', gap: 4 }}
                >
                  {isIssuesExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                  <span>{isIssuesExpanded ? 'Collapse List' : 'Expand List'}</span>
                </button>
              </div>

              {/* Severity & Type Metric Pills */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
                <button
                  onClick={() => setIssueFilterSeverity('ALL')}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)',
                    background: issueFilterSeverity === 'ALL' ? 'var(--bg-elevated)' : 'transparent',
                    color: issueFilterSeverity === 'ALL' ? 'var(--text-bright)' : 'var(--text-secondary)',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <span>All Severities</span>
                  <span style={{ opacity: 0.7 }}>({allIssues.length})</span>
                </button>

                {['CRITICAL', 'WARNING', 'INFO'].map((sev) => {
                  const count = severityCounts[sev] || 0;
                  const sevDef = SEVERITY_MAP[sev] || SEVERITY_MAP.INFO;
                  const isSelected = issueFilterSeverity === sev;
                  return (
                    <button
                      key={sev}
                      onClick={() => setIssueFilterSeverity(isSelected ? 'ALL' : sev)}
                      style={{
                        padding: '6px 12px',
                        borderRadius: 'var(--radius-sm)',
                        border: `1px solid ${isSelected ? sevDef.color : sevDef.border}`,
                        background: isSelected ? sevDef.bg : 'transparent',
                        color: sevDef.color,
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        transition: 'all 150ms ease',
                      }}
                    >
                      <span className="badge-dot" style={{ background: sevDef.color, width: 6, height: 6 }} />
                      <span>{sev}</span>
                      <span style={{ opacity: 0.85, fontWeight: 700 }}>({count})</span>
                    </button>
                  );
                })}

                <div style={{ width: 1, background: 'var(--border)', margin: '0 4px' }} />

                {/* Bug Type filter pill buttons */}
                {Object.entries(typeCounts).map(([type, count]) => {
                  const isSelected = issueFilterType === type;
                  const b = BUG_TYPE_MAP[type] || { label: type };
                  return (
                    <button
                      key={type}
                      onClick={() => setIssueFilterType(isSelected ? 'ALL' : type)}
                      style={{
                        padding: '6px 10px',
                        borderRadius: 'var(--radius-sm)',
                        border: '1px solid var(--border)',
                        background: isSelected ? 'rgba(56, 189, 248, 0.15)' : 'transparent',
                        color: isSelected ? '#38bdf8' : 'var(--text-muted)',
                        fontSize: '0.6875rem',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 5,
                      }}
                    >
                      <span>{b.label}</span>
                      <span style={{ opacity: 0.7 }}>({count})</span>
                    </button>
                  );
                })}
              </div>

              {/* Search & Filter Toolbar */}
              <div style={{ display: 'flex', gap: 10, marginBottom: 12, alignItems: 'center' }}>
                <div style={{ position: 'relative', flex: 1 }}>
                  <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                  <input
                    type="text"
                    value={issueSearch}
                    onChange={(e) => setIssueSearch(e.target.value)}
                    placeholder="Search issues by filename, rule, or description…"
                    style={{
                      width: '100%',
                      padding: '8px 12px 8px 32px',
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border)',
                      borderRadius: 'var(--radius-sm)',
                      color: 'var(--text-bright)',
                      fontSize: '0.75rem',
                    }}
                  />
                </div>
                {(issueSearch || issueFilterSeverity !== 'ALL' || issueFilterType !== 'ALL') && (
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      setIssueSearch('');
                      setIssueFilterSeverity('ALL');
                      setIssueFilterType('ALL');
                    }}
                    style={{ height: 32, fontSize: '0.6875rem' }}
                  >
                    Reset Filters
                  </button>
                )}
              </div>

              {/* Informational Notice */}
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: 12 }}>
                Showing <strong>{filteredIssues.length}</strong> of <strong>{allIssues.length}</strong> issues
                {results.issues_truncated ? ` (${results.issues_total || results.issue_summary?.total} total in repository)` : ''}
                {severityCounts.INFO > 0 ? ` · ${severityCounts.INFO} informational/TODO items were safely deferred to preserve the AI repair budget for high-impact syntax & logic fixes.` : ''}
              </div>

              {/* Collapsible Issue List */}
              {isIssuesExpanded && (
                <div style={{
                  maxHeight: 340,
                  overflowY: 'auto',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                  paddingRight: 4,
                }}>
                  {filteredIssues.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--text-muted)', fontSize: '0.75rem' }}>
                      No issues match your current filters.
                    </div>
                  ) : (
                    filteredIssues.map((issue, idx) => {
                      const sev = (issue.severity || 'WARNING').toUpperCase();
                      const sevDef = SEVERITY_MAP[sev] || SEVERITY_MAP.INFO;
                      const b = BUG_TYPE_MAP[issue.bug_type] || { cls: 'badge-neutral', label: issue.bug_type || 'ISSUE' };

                      // Check if this issue had an AI fix attempt
                      const matchedFix = results.fixes?.find(
                        f => f.file === issue.file && Math.abs((f.line || 0) - (issue.line || 0)) <= 2
                      );
                      const isCommitted = matchedFix?.status === 'applied' && matchedFix?.commitStatus === 'committed';
                      const isAttempted = Boolean(matchedFix);

                      return (
                        <div
                          key={`${issue.file || 'f'}-${issue.line || 0}-${idx}`}
                          style={{
                            display: 'flex',
                            alignItems: 'flex-start',
                            justifyContent: 'space-between',
                            gap: 12,
                            padding: '8px 12px',
                            background: 'var(--bg-elevated)',
                            border: '1px solid var(--border)',
                            borderRadius: 'var(--radius-sm)',
                            fontSize: '0.75rem',
                          }}
                        >
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
                              <span className="mono" style={{ color: '#38bdf8', fontWeight: 600 }}>
                                {issue.file || 'unknown'}:{issue.line || 0}
                              </span>
                              <span
                                className={`badge ${sevDef.cls}`}
                                style={{ fontSize: '0.5625rem', padding: '1px 6px' }}
                              >
                                {sev}
                              </span>
                              <span
                                className={`badge ${b.cls}`}
                                style={{ fontSize: '0.5625rem', padding: '1px 6px' }}
                              >
                                {b.label}
                              </span>
                              {issue.source && (
                                <span className="badge badge-neutral" style={{ fontSize: '0.5625rem', padding: '1px 6px' }}>
                                  {issue.source}
                                </span>
                              )}
                              {isCommitted && (
                                <span className="badge badge-success" style={{ fontSize: '0.5625rem', padding: '1px 6px' }}>
                                  Fix Committed
                                </span>
                              )}
                              {!isCommitted && isAttempted && (
                                <span className="badge badge-warning" style={{ fontSize: '0.5625rem', padding: '1px 6px' }}>
                                  Fix Attempted
                                </span>
                              )}
                            </div>
                            <p style={{ color: 'var(--text-secondary)', margin: 0, lineHeight: 1.4 }}>
                              {issue.description || 'Issue detected'}
                            </p>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          )}

          {/* Diagnostics & Evidence */}
          {(results.analysis || results.test || results.diagnostics?.length > 0) && (
            <div className="card hover-lift" style={{ borderTop: '1px solid rgba(56, 189, 248, 0.28)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                <h3 style={{ fontSize: '0.9375rem', fontWeight: 600, color: 'var(--text-bright)' }}>
                  Diagnostics & Evidence
                </h3>
                {results.analysis?.status && (
                  <span className={`badge ${results.analysis.status === 'degraded' ? 'badge-warning' : 'badge-success'}`}>
                    {results.analysis.status === 'degraded' ? 'Degraded analysis' : 'Analysis complete'}
                  </span>
                )}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10, marginBottom: 12 }}>
                {[
                  { label: 'Analysis Engine', value: results.analysis?.engine || '—' },
                  { label: 'Files Scanned', value: results.analysis?.filesScanned ?? '—' },
                  { label: 'AST Files', value: results.analysis?.astFiles ?? '—' },
                  { label: 'Syntax Findings', value: results.analysis?.syntaxErrors ?? 0 },
                ].map((item) => (
                  <div key={item.label} style={{ padding: '8px 10px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)' }}>
                    <p style={{ fontSize: '0.625rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>{item.label}</p>
                    <p style={{ fontSize: '0.8125rem', color: 'var(--text-bright)', fontWeight: 600, marginTop: 2 }}>{String(item.value)}</p>
                  </div>
                ))}
              </div>

              {results.analysis?.syntaxErrors > 0 && (
                <div className="alert alert-warning" style={{ marginBottom: 10, fontSize: '0.75rem' }}>
                  <AlertCircle size={14} aria-hidden="true" />
                  <span>Syntax findings are repository issues reported by the analyzer; they do not mean the AST engine failed to initialize.</span>
                </div>
              )}

              {results.fix_diagnostics && (
                <div style={{ marginBottom: 10, padding: 10, background: 'rgba(56, 189, 248, 0.06)', border: '1px solid rgba(56, 189, 248, 0.18)', borderRadius: 'var(--radius-sm)', fontSize: '0.75rem' }}>
                  <strong style={{ color: 'var(--text-bright)' }}>Fix provider:</strong>{' '}
                  <span style={{ color: 'var(--text-secondary)' }}>
                    {results.fix_diagnostics.provider || 'unknown'}{results.fix_diagnostics.aiConfigured === false ? ' (Gemini key missing; deterministic fallback used)' : ''}
                    {' · '}attempted {results.fix_diagnostics.attempted ?? 0}
                    {' · '}generated {results.fix_diagnostics.generated ?? 0}
                    {' · '}committed {results.fix_diagnostics.committed ?? 0}
                    {' · '}unfixable {results.fix_diagnostics.unfixable ?? 0}
                  </span>
                  {results.fix_diagnostics.errors?.length > 0 && (
                    <div style={{ marginTop: 5, color: '#fbbf24' }}>
                      Provider/fix diagnostics: {results.fix_diagnostics.errors.slice(0, 3).map((entry) => `${entry.code}: ${entry.message}`).join(' · ')}
                    </div>
                  )}
                </div>
              )}

              {results.test && (
                <div style={{ marginBottom: results.diagnostics?.length ? 10 : 0, fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                  Tests: <strong style={{ color: 'var(--text-bright)' }}>{results.test.diagnostics?.status || 'unknown'}</strong>
                  {' · '}{results.test.sandboxed ? 'Docker sandbox' : 'local execution'}
                  {results.test.diagnostics?.command ? ` · ${results.test.diagnostics.command}` : ''}
                </div>
              )}

              {results.github_auth_mode && (
                <div style={{ marginBottom: 10, fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                  GitHub access: <strong style={{ color: 'var(--text-bright)' }}>{results.github_auth_mode}</strong>
                </div>
              )}

              {results.diagnostics?.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {results.diagnostics.map((diagnostic, idx) => (
                    <div key={`${diagnostic.stage || 'diagnostic'}-${idx}`} style={{ padding: '8px 10px', background: 'rgba(245, 158, 11, 0.08)', border: '1px solid rgba(245, 158, 11, 0.2)', borderRadius: 'var(--radius-sm)', fontSize: '0.75rem' }}>
                      <span className="mono" style={{ color: '#fbbf24' }}>{diagnostic.stage || 'diagnostic'}</span>
                      {diagnostic.file ? <span style={{ color: 'var(--text-muted)' }}> · {diagnostic.file}</span> : null}
                      <span style={{ color: 'var(--text-secondary)' }}> — {diagnostic.message}</span>
                    </div>
                  ))}
                </div>
              )}

              {results.test?.diagnostics?.rawOutputPreview && (
                <details style={{ marginTop: 10 }}>
                  <summary style={{ cursor: 'pointer', color: 'var(--text-secondary)', fontSize: '0.75rem' }}>Show test output preview</summary>
                  <pre className="diff-container" style={{ marginTop: 8, padding: 10, maxHeight: 120, overflow: 'auto', whiteSpace: 'pre-wrap', fontSize: '0.6875rem' }}>
                    {results.test.diagnostics.rawOutputPreview}
                  </pre>
                </details>
              )}

              {results.logs?.length > 0 && (
                <details style={{ marginTop: 10 }}>
                  <summary style={{ cursor: 'pointer', color: 'var(--text-secondary)', fontSize: '0.75rem' }}>Show persisted execution log ({results.logs.length} events)</summary>
                  <div className="diff-container" style={{ marginTop: 8, padding: 10, maxHeight: 180, overflow: 'auto', fontFamily: 'var(--font-mono)', fontSize: '0.6875rem' }}>
                    {results.logs.map((log, idx) => (
                      <div key={`${log.timestamp || 'log'}-${idx}`} style={{ display: 'flex', gap: 8, marginBottom: 3 }}>
                        <span style={{ color: 'var(--text-muted)' }}>{log.timestamp ? new Date(log.timestamp).toLocaleTimeString() : '—'}</span>
                        <span style={{ color: '#38bdf8' }}>[{log.stage}]</span>
                        <span style={{ color: 'var(--text-secondary)' }}>{log.message}</span>
                        {log.details && <span style={{ color: 'var(--text-muted)' }}> {JSON.stringify(log.details)}</span>}
                      </div>
                    ))}
                  </div>
                </details>
              )}
            </div>
          )}

          {/* 21st.dev AI Code Diff Card for Applied Fixes */}
          {results.fixes && results.fixes.length > 0 && (() => {
            const appliedCount = results.fixes.filter(f => f.status === 'applied' && f.commitStatus === 'committed').length;
            return (
              <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                <div style={{ padding: '12px 18px', borderBottom: '1px solid var(--border)', background: 'var(--bg-surface)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <h3 style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-bright)' }}>
                    Patch Synthesis & Applied Fixes ({appliedCount} Applied / {results.fixes.length} Attempted)
                  </h3>
                  <span className="badge badge-brand" style={{ fontSize: '0.6875rem' }}>
                    {appliedCount === results.fixes.length ? '100% Success Rate' : `${Math.round((appliedCount / results.fixes.length) * 100)}% Success Rate`}
                  </span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 16 }}>
                  {results.fixes.map((fix, idx) => {
                    const b = BUG_TYPE_MAP[fix.bug_type] || { cls: 'badge-neutral', label: fix.bug_type };
                    const isApplied = fix.status === 'applied' && fix.commitStatus === 'committed';
                    const isSkipped = fix.status === 'skipped';
                    const isGenerated = fix.status === 'applied' && !isApplied;
                    const statusClass = isApplied ? 'badge-success' : isSkipped ? 'badge-neutral' : 'badge-warning';
                    const statusLabel = isApplied ? 'Committed' : isGenerated ? 'Generated, not committed' : isSkipped ? 'Skipped' : fix.status === 'unfixable' ? 'Unfixable' : fix.status;

                    return (
                      <div key={idx} className="diff-container stagger-item hover-lift" style={{ '--i': idx }}>
                        <div className="diff-header">
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span className="mono">{fix.file}:{fix.line}</span>
                            <span className={`badge ${b.cls}`}>{b.label}</span>
                            <span className="badge badge-neutral">{fix.source || 'analysis'}</span>
                          </div>
                          <span className={`badge ${statusClass}`}>{statusLabel}</span>
                        </div>
                        <div className="diff-line diff-line-removed">
                          <span className="diff-line-number">{fix.line}</span>
                          <code>{fix.description || `${fix.bug_type} issue detected`}</code>
                        </div>
                        <div className={isApplied ? 'diff-line diff-line-added' : 'diff-line'} style={!isApplied ? { background: 'rgba(245, 158, 11, 0.08)', color: '#fbbf24' } : undefined}>
                          <span className="diff-line-number">{fix.line}</span>
                          <code>{isApplied ? (fix.explanation || fix.commitMessage || 'Fix applied by AI agent') : `// ${fix.explanation || 'No safe patch generated'}`}</code>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}
