/**
 * RepoHealerEngine — Autonomous Repository Healing System
 * 
 * This is the main orchestrator for the "repo_heal" mode.
 * It clones a repo, discovers/runs tests, runs AST analysis,
 * applies AI-powered fixes, and creates a PR with the healing branch.
 * 
 * DOES NOT touch existing PR review workflow.
 */

import { RepoCloner } from './cloner.js';
import { TestRunner } from './test-runner.js';
import { RepoAnalyzer } from './analyzer.js';
import { FixAgent } from './agents/fix-agent.js';
import { CIAgent } from './agents/ci-agent.js';
import { buildHealingGraph } from './agents/langgraph-orchestrator.js';
import { BranchManager } from './branch-manager.js';
import { PRCreator } from './pr-creator.js';

export class RepoHealerEngine {
    constructor({ repoUrl, teamName, leaderName }) {
        this.repoUrl = repoUrl;
        this.teamName = teamName;
        this.leaderName = leaderName;

        // Parse owner/repo from URL
        const parsed = this._parseRepoUrl(repoUrl);
        this.owner = parsed.owner;
        this.repo = parsed.repo;

        // Generate branch name: TEAMNAME_LEADERNAME_AI_Fix
        this.branchName = this._generateBranchName(teamName, leaderName);

        // State tracking
        this.startTime = null;
        this.results = {
            repo: repoUrl,
            branch_created: this.branchName,
            total_failures_detected: 0,
            total_fixes_applied: 0,
            final_ci_status: 'PENDING',
            retry_count: 0,
            execution_time: 0,
            pr_url: null,
            issues: [],
            issue_summary: null,
            fixes: [],
            fix_attempts: 0,
            fix_deferred: 0,
            fix_coverage: 0,
            fix_diagnostics: null,
            commit_failures: 0,
            ci_timeline: [],
            logs: [],
            test: null,
            analysis: null,
            diagnostics: [],
        };

        // Module instances (initialized in run())
        this.cloner = null;
        this.testRunner = null;
        this.analyzer = null;
        this.fixAgent = null;
        this.ciAgent = null;
        this.orchestrator = null;
        this.branchManager = null;
        this.prCreator = null;

        // Event callbacks for real-time dashboard updates
        this._onProgress = null;
    }

    /**
     * Set progress callback for real-time updates
     */
    onProgress(callback) {
        this._onProgress = callback;
    }

    /**
     * Emit progress event
     */
    _emit(stage, data) {
        const event = { stage, timestamp: new Date().toISOString(), ...data };
        this.results.logs.push({
            stage: event.stage,
            timestamp: event.timestamp,
            message: event.message || '',
            details: summarizeLogDetails(data),
        });
        if (this._onProgress) {
            this._onProgress(event);
        }
        console.log(`[RepoHealer] [${stage}]`, data?.message || '');
    }

    /**
     * Main execution pipeline — STRICT ORDER
     */
    async run() {
        this.startTime = Date.now();
        this._emit('start', { message: `Starting healing for ${this.owner}/${this.repo}` });

        try {
            // STEP 1 — Clone Repository
            this._emit('clone', { message: 'Cloning repository...' });
            this.cloner = new RepoCloner(this.owner, this.repo);
            const { localPath, defaultBranch, installationId } = await this.cloner.clone();
            this._emit('clone', { message: `Cloned to ${localPath}, branch: ${defaultBranch}` });

            // STEP 2 — Discover & Run Tests (Docker sandboxed if available)
            this._emit('test', { message: 'Discovering and running tests...' });
            this.testRunner = new TestRunner(localPath, { useDocker: true });
            const testResults = await this.testRunner.discoverAndRun();
            this.results.test = {
                projectType: testResults.projectType,
                testFiles: testResults.testFiles,
                totalTests: testResults.totalTests,
                passed: testResults.passed,
                failed: testResults.failed,
                sandboxed: Boolean(testResults.sandboxed),
                diagnostics: testResults.diagnostics || this.testRunner.getDiagnostics(),
            };
            const sandboxLabel = testResults.sandboxed ? '🐳 Docker sandbox' : '⚠️ Local (no sandbox)';
            this._emit('test', {
                message: `Tests complete [${sandboxLabel}]: ${testResults.failures.length} failures found`,
                failures: testResults.failures.length,
                diagnostics: this.results.test.diagnostics,
            });

            // STEP 3 — AST Static Analysis
            this._emit('analyze', { message: 'Running AST analysis on full repository...' });
            this.analyzer = new RepoAnalyzer(localPath);
            const astIssues = await this.analyzer.analyze();
            const analysisDiagnostics = this.analyzer.getDiagnostics();
            this.results.analysis = analysisDiagnostics;
            this.results.diagnostics = [
                ...(this.results.test.diagnostics?.errors || []).map((error) => ({ ...error, stage: `test:${error.stage}` })),
                ...(analysisDiagnostics.errors || []),
            ];
            this._emit('analyze', {
                message: analysisDiagnostics.status === 'degraded'
                    ? `Static analysis completed in degraded mode (${analysisDiagnostics.engine}): ${astIssues.length} issues found`
                    : `AST analysis complete: ${astIssues.length} issues found`,
                issues: astIssues.length,
                diagnostics: analysisDiagnostics,
            });

            // Merge test failures + AST issues into unified issue list
            const allIssues = this._mergeIssues(testResults.failures, astIssues);
            this.results.total_failures_detected = allIssues.length;
            this.results.issues = allIssues;
            this.results.issue_summary = summarizeIssues(allIssues);

            const typeSummary = Object.entries(this.results.issue_summary.byType || {})
                .map(([type, count]) => `${type}: ${count}`)
                .join(', ');
            const severitySummary = Object.entries(this.results.issue_summary.bySeverity || {})
                .map(([sev, count]) => `${sev}: ${count}`)
                .join(', ');

            this._emit('analyze', {
                message: `Analyzed repository: ${allIssues.length} issues detected [${severitySummary || 'none'}]. Categories: ${typeSummary || 'none'}.`,
                issues: allIssues.length,
                diagnostics: {
                    ...analysisDiagnostics,
                    issueBreakdown: {
                        byType: this.results.issue_summary.byType,
                        bySeverity: this.results.issue_summary.bySeverity,
                        total: allIssues.length,
                    },
                },
            });

            if (this.results.issue_summary.topFiles?.length > 0) {
                const topFilesList = this.results.issue_summary.topFiles
                    .slice(0, 5)
                    .map((f) => `${f.file} (${f.count})`)
                    .join(', ');
                this._emit('analyze', {
                    message: `Top affected files: ${topFilesList}`,
                });
            }

            if (allIssues.length === 0) {
                this._emit('complete', { message: 'No issues found! Repository is clean.' });
                this.results.final_ci_status = 'PASSED';
                this.results.execution_time = Date.now() - this.startTime;
                return this.results;
            }

            // STEP 4 — Create AI Branch
            this._emit('branch', { message: `Creating branch: ${this.branchName}` });
            this.branchManager = new BranchManager(this.owner, this.repo, installationId);
            await this.branchManager.createBranch(this.branchName, defaultBranch);
            this._emit('branch', { message: `Branch ${this.branchName} created` });

            // STEP 5 — LangGraph Multi-Agent Orchestration
            this._emit('fix', { message: 'Starting LangGraph multi-agent orchestration...' });
            this.fixAgent = new FixAgent();
            this.ciAgent = new CIAgent(this.owner, this.repo, installationId);
            this.prCreator = new PRCreator(this.owner, this.repo, installationId);

            // Build and invoke the LangGraph state graph
            const healingGraph = buildHealingGraph();

            const graphResult = await healingGraph.invoke({
                repo_url: this.repoUrl,
                team_name: this.teamName,
                leader_name: this.leaderName,
                default_branch: defaultBranch,
                ai_branch: this.branchName,
                installation_id: installationId,
                issues: allIssues,
                _services: {
                    fixAgent: this.fixAgent,
                    ciAgent: this.ciAgent,
                    branchManager: this.branchManager,
                    prCreator: this.prCreator,
                    onProgress: (data) => this._emit('orchestrator', data),
                },
            });

            // Update results from graph final state
            const committedFixes = graphResult.fixes_applied.filter(
                (fix) => fix.status === 'applied' && fix.commitStatus === 'committed',
            ).length;
            const commitFailures = graphResult.fixes_applied.filter(
                (fix) => fix.status === 'commit_failed',
            ).length;
            const deferredFixes = graphResult.fixes_applied.filter(
                (fix) => fix.status === 'deferred',
            ).length;
            this.results.total_fixes_applied = committedFixes;
            this.results.fix_attempts = graphResult.fixes_applied.length - deferredFixes;
            this.results.fix_deferred = deferredFixes;
            this.results.commit_failures = commitFailures;
            this.results.fix_coverage = this.results.total_failures_detected > 0
                ? Number((committedFixes / this.results.total_failures_detected).toFixed(3))
                : 1;
            const fixDiagnostics = this.fixAgent.getDiagnostics?.() || {};
            this.results.fix_diagnostics = {
                ...fixDiagnostics,
                attempted: this.results.fix_attempts,
                generated: graphResult.fixes_applied.filter((fix) => fix.status === 'applied').length,
                committed: committedFixes,
                unfixable: graphResult.fixes_applied.filter((fix) => fix.status === 'unfixable').length,
                errors: [
                    ...(fixDiagnostics.errors || []),
                    ...graphResult.fixes_applied
                        .filter((fix) => fix.status === 'error' || fix.status === 'commit_failed')
                        .map((fix) => ({
                            code: fix.providerCode || fix.status,
                            message: fix.explanation || 'Fix failed',
                        })),
                ],
            };
            this.results.final_ci_status = graphResult.ci_status;
            this.results.retry_count = graphResult.retry_count;
            this.results.pr_url = graphResult.pr_url;
            this.results.fixes = graphResult.fixes_applied;
            this.results.ci_timeline = graphResult.ci_timeline;
            this._appendExecutionLogs(graphResult.logs);

            this.results.execution_time = Date.now() - this.startTime;

            this._emit('complete', {
                message: `Healing complete! ${this.results.total_fixes_applied} fixes applied. CI: ${this.results.final_ci_status}`,
            });

            return this.results;

        } catch (error) {
            const message = safeErrorMessage(error);
            this.results.execution_time = Date.now() - this.startTime;
            this.results.final_ci_status = 'FAILED';
            this.results.error = {
                message,
                timestamp: new Date().toISOString(),
            };
            this.results.diagnostics.push({ stage: 'pipeline', message });
            console.error('[RepoHealer] Pipeline failed:', message);
            this._emit('error', { message });
            throw error;
        } finally {
            // Cleanup cloned repo
            if (this.cloner) {
                await this.cloner.cleanup();
            }
        }
    }

    /**
     * Parse GitHub repo URL into owner/repo
     */
    _parseRepoUrl(url) {
        // Handle formats:
        // https://github.com/owner/repo
        // https://github.com/owner/repo.git
        // git@github.com:owner/repo.git
        const httpsMatch = url.match(/github\.com\/([^/]+)\/([^/.]+)/);
        const sshMatch = url.match(/github\.com:([^/]+)\/([^/.]+)/);
        const match = httpsMatch || sshMatch;

        if (!match) {
            throw new Error(`Invalid GitHub URL: ${url}`);
        }

        return { owner: match[1], repo: match[2] };
    }

    /**
     * Generate branch name: TEAMNAME_LEADERNAME_AI_Fix
     * ALL CAPS, spaces → underscores, no special chars
     */
    _generateBranchName(teamName, leaderName) {
        const clean = (str) =>
            str.toUpperCase().replace(/[^A-Z0-9\s]/g, '').replace(/\s+/g, '_').trim();
        return `${clean(teamName)}_${clean(leaderName)}_AI_Fix`;
    }

    /**
     * Merge test failures and AST issues into unified format
     */
    _mergeIssues(testFailures, astIssues) {
        const issues = [];

        // Convert test failures to standard issue format
        for (const failure of testFailures) {
            issues.push({
                file: failure.file || 'unknown',
                line: failure.line || 0,
                bug_type: this._classifyTestFailure(failure),
                description: failure.message,
                code_snippet: failure.snippet || '',
                source: 'test',
                severity: 'CRITICAL',
                rule: 'test-suite-failure',
            });
        }

        // AST issues are already in correct format
        for (const issue of astIssues) {
            issues.push({
                file: issue.file,
                line: issue.line,
                bug_type: issue.bug_type,
                description: issue.description,
                code_snippet: issue.code_snippet || '',
                source: issue.source || 'ast',
                severity: (issue.severity || 'WARNING').toUpperCase(),
                rule: issue.rule || 'unknown',
            });
        }

        return issues;
    }

    /**
     * Classify a test failure into bug type enum
     */
    _classifyTestFailure(failure) {
        const msg = (failure.message || '').toLowerCase();
        if (msg.includes('syntax') || msg.includes('unexpected token')) return 'SYNTAX';
        if (msg.includes('import') || msg.includes('module') || msg.includes('require')) return 'IMPORT';
        if (msg.includes('type') || msg.includes('undefined is not')) return 'TYPE_ERROR';
        if (msg.includes('indent') || msg.includes('whitespace')) return 'INDENTATION';
        if (msg.includes('lint')) return 'LINTING';
        return 'LOGIC';
    }

    _appendExecutionLogs(logs = []) {
        for (const log of logs) {
            if (!log?.message) continue;
            const duplicate = this.results.logs.some((existing) =>
                existing.stage === log.stage && existing.message === log.message && existing.timestamp === log.timestamp,
            );
            if (!duplicate) {
                this.results.logs.push({
                    stage: log.stage || 'pipeline',
                    timestamp: log.timestamp || new Date().toISOString(),
                    message: log.message,
                    details: summarizeLogDetails(log),
                });
            }
        }
    }
}

function safeErrorMessage(error) {
    return String(error?.message || 'Healing pipeline failed')
        .replace(/x-access-token:[^@\s]+@/gi, 'x-access-token:[REDACTED]@')
        .slice(0, 1000);
}

function summarizeIssues(issues) {
    const byType = {};
    const bySeverity = {};
    const bySource = {};
    const byFile = {};

    for (const issue of issues) {
        const type = issue.bug_type || 'UNKNOWN';
        const severity = (issue.severity || 'WARNING').toUpperCase();
        const source = issue.source || 'unknown';
        const file = issue.file || 'unknown';
        byType[type] = (byType[type] || 0) + 1;
        bySeverity[severity] = (bySeverity[severity] || 0) + 1;
        bySource[source] = (bySource[source] || 0) + 1;
        byFile[file] = (byFile[file] || 0) + 1;
    }

    return {
        total: issues.length,
        byType,
        bySeverity,
        bySource,
        topFiles: Object.entries(byFile)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 10)
            .map(([file, count]) => ({ file, count })),
    };
}

function summarizeLogDetails(data = {}) {
    const details = {};
    for (const key of ['issues', 'failures', 'selected', 'deferred', 'provider', 'attempted', 'generated', 'committed', 'authMode']) {
        if (typeof data[key] === 'number' || typeof data[key] === 'string') details[key] = data[key];
    }

    if (data.diagnostics && typeof data.diagnostics === 'object') {
        const diagnosticKeys = ['status', 'engine', 'filesDiscovered', 'filesScanned', 'astFiles', 'fallbackFiles', 'syntaxErrors', 'queryFailures', 'command', 'exitCode', 'sandboxed'];
        details.diagnostics = Object.fromEntries(
            diagnosticKeys
                .filter((key) => data.diagnostics[key] !== undefined)
                .map((key) => [key, data.diagnostics[key]]),
        );
    }

    return Object.keys(details).length > 0 ? details : undefined;
}
