/**
 * LangGraph-based Multi-Agent Orchestrator
 * 
 * Replaces the manual sequential orchestrator with a formal
 * LangGraph StateGraph that controls flow and retry logic.
 * 
 * Graph Flow:
 *   analyze_repo → generate_fixes → apply_commit → push_branch
 *   → monitor_ci → retry_decision → (generate_fixes | end)
 * 
 * All existing modules (FixAgent, CIAgent, BranchManager, PRCreator)
 * are wrapped as LangGraph node functions. Business logic is untouched.
 * 
 * Gemini remains the LLM inside FixAgent.
 * LangGraph controls flow, state, and retry edges.
 */

import { StateGraph, Annotation, START, END } from '@langchain/langgraph';

// ===========================================================
// 1. STATE DEFINITION
// ===========================================================

const HealingState = Annotation.Root({
    // Input
    repo_url: Annotation({ reducer: (_, v) => v, default: () => '' }),
    team_name: Annotation({ reducer: (_, v) => v, default: () => '' }),
    leader_name: Annotation({ reducer: (_, v) => v, default: () => '' }),

    // Repo context
    default_branch: Annotation({ reducer: (_, v) => v, default: () => '' }),
    ai_branch: Annotation({ reducer: (_, v) => v, default: () => '' }),
    installation_id: Annotation({ reducer: (_, v) => v, default: () => null }),

    // Analysis
    issues: Annotation({ reducer: (_, v) => v, default: () => [] }),

    // Fixes
    fixes_applied: Annotation({
        reducer: (existing, incoming) => [...existing, ...incoming],
        default: () => [],
    }),

    // CI tracking
    retry_count: Annotation({ reducer: (_, v) => v, default: () => 0 }),
    ci_attempt: Annotation({ reducer: (_, v) => v, default: () => 0 }),
    ci_status: Annotation({ reducer: (_, v) => v, default: () => 'PENDING' }),
    ci_timeline: Annotation({
        reducer: (existing, incoming) => [...existing, ...incoming],
        default: () => [],
    }),

    // PR
    pr_url: Annotation({ reducer: (_, v) => v, default: () => null }),
    pr_number: Annotation({ reducer: (_, v) => v, default: () => null }),

    // Logs
    logs: Annotation({
        reducer: (existing, incoming) => [...existing, ...incoming],
        default: () => [],
    }),

    // Internal — service references (not serialized)
    _services: Annotation({ reducer: (_, v) => v, default: () => ({}) }),
});

const MAX_FIXES_PER_PASS = 10;
const FIX_PASS_TIMEOUT_MS = 45000;
const FIX_REQUEST_TIMEOUT_MS = 8000;

// ===========================================================
// 2. NODE FUNCTIONS (wrappers around existing modules)
// ===========================================================

/**
 * Node: analyze_repo
 * Uses TestRunner + RepoAnalyzer to produce issue list.
 * (Analysis already done before graph — issues passed in as input)
 */
async function analyzeRepo(state) {
    const { _services: svc } = state;
    const { onProgress } = svc || {};
    const log = `[analyze_repo] Processing ${state.issues.length} issues from analysis phase`;
    console.log(log);

    if (state.issues.length === 0) {
        onProgress?.({ stage: 'analyze_repo', message: 'No issues found – repository is clean' });
        return {
            ci_status: 'PASSED',
            logs: [{ stage: 'analyze_repo', message: 'No issues found – repo is clean', timestamp: new Date().toISOString() }],
        };
    }

    const byType = {};
    for (const issue of state.issues) {
        byType[issue.bug_type] = (byType[issue.bug_type] || 0) + 1;
    }

    const summary = Object.entries(byType).map(([t, c]) => `${t}: ${c}`).join(', ');
    onProgress?.({ stage: 'analyze_repo', message: `Found ${state.issues.length} issues – breakdown: ${summary}` });

    return {
        logs: [{
            stage: 'analyze_repo',
            message: `Found ${state.issues.length} issues – ${summary}`,
            timestamp: new Date().toISOString(),
        }],
    };
}

/**
 * Node: generate_fixes
 * Uses FixAgent (Gemini-powered) to fix issues one at a time.
 */
async function generateFixes(state) {
    const { _services: svc } = state;
    const { fixAgent, branchManager, onProgress } = svc;
    const fixes = [];
    const passDeadline = Date.now() + FIX_PASS_TIMEOUT_MS;

    // Determine which issues to fix
    // On first run: prioritize critical issues. On retry: CI failure issues from last round
    const candidateIssues = state.retry_count > 0
        ? state.issues.filter((i) => i.source === 'ci')
        : state.issues;

    // Filter out informational noise (TODO/FIXME comments, console.log, print statements)
    // which cannot be meaningfully auto-fixed by AI and waste the limited fix budget
    const isNoiseOrUnfixable = (issue) => {
        const desc = (issue.description || '').toLowerCase();
        const rule = (issue.rule || '').toLowerCase();
        const isInfoSeverity = (issue.severity || '').toUpperCase() === 'INFO';

        if (desc.includes('todo') || desc.includes('fixme') || desc.includes('hack') || desc.includes('xxx') ||
            rule.includes('todo') || rule.includes('fixme')) {
            return true;
        }

        if (isInfoSeverity && (desc.includes('console') || desc.includes('print statement') || rule.includes('console'))) {
            return true;
        }

        if (isInfoSeverity && issue.bug_type === 'LINTING') {
            return true;
        }

        return false;
    };

    const actionableIssues = candidateIssues.filter((i) => !isNoiseOrUnfixable(i));
    const noiseCount = candidateIssues.length - actionableIssues.length;

    const fixProvider = fixAgent.getDiagnostics?.() || {};

    if (actionableIssues.length === 0 && candidateIssues.length > 0) {
        onProgress?.({
            stage: 'generate_fixes',
            message: `Scanned ${candidateIssues.length} issues; all items are informational/TODO comments. No high-impact syntax or logic errors require automated code modification.`,
            selected: 0,
            deferred: candidateIssues.length,
            provider: fixProvider.provider || 'none',
        });
        return {
            fixes_applied: [],
            logs: [{
                stage: 'generate_fixes',
                message: `0 actionable fixes required (${candidateIssues.length} informational/TODO issues skipped)`,
                timestamp: new Date().toISOString(),
            }],
        };
    }

    // Prioritize high-impact issues:
    // 1. Severity: CRITICAL > WARNING > INFO
    // 2. Bug type: SYNTAX / SECURITY > TYPE_ERROR > LOGIC > IMPORT > INDENTATION > LINTING
    const severityRank = { 'CRITICAL': 1, 'HIGH': 1, 'WARNING': 2, 'MEDIUM': 2, 'LOW': 3, 'INFO': 4 };
    const priorityMap = { 'SYNTAX': 1, 'SECURITY': 1, 'TYPE_ERROR': 2, 'LOGIC': 3, 'IMPORT': 4, 'INDENTATION': 5, 'LINTING': 6 };

    const sortedIssues = [...actionableIssues].sort((a, b) => {
        const sA = severityRank[(a.severity || '').toUpperCase()] || 3;
        const sB = severityRank[(b.severity || '').toUpperCase()] || 3;
        if (sA !== sB) return sA - sB;

        const pA = priorityMap[a.bug_type] || 7;
        const pB = priorityMap[b.bug_type] || 7;
        return pA - pB;
    });

    // Cap each pass so a large repository remains responsive. The result
    // reports deferred issues separately instead of pretending all issues
    // were attempted in this request.
    const issuesToFix = sortedIssues.slice(0, MAX_FIXES_PER_PASS);

    onProgress?.({
        stage: 'generate_fixes',
        message: `Selected ${issuesToFix.length} prioritized actionable issues (out of ${actionableIssues.length} actionable, ${candidateIssues.length} total) for repair pass (${noiseCount} informational/TODO items deferred). Fix provider: ${fixProvider.provider || 'unknown'}${fixProvider.aiConfigured === false ? ' (fallback mode)' : ''}.`,
        selected: issuesToFix.length,
        deferred: Math.max(0, candidateIssues.length - issuesToFix.length),
        provider: fixProvider.provider || 'unknown',
    });

    // Group by file
    const issuesByFile = {};
    for (const issue of issuesToFix) {
        if (!issuesByFile[issue.file]) issuesByFile[issue.file] = [];
        issuesByFile[issue.file].push(issue);
    }

    let issueIndex = 0;
    for (const [filePath, fileIssues] of Object.entries(issuesByFile)) {
        let content = await branchManager.getFileContent(filePath, state.ai_branch);
        if (!content) {
            for (const issue of fileIssues) {
                issueIndex++;
                fixes.push({
                    file: filePath, line: issue.line, bug_type: issue.bug_type,
                    description: issue.description, source: issue.source || 'unknown', commitMessage: '', status: 'skipped', explanation: 'File not found in branch',
                });
                onProgress?.({ stage: 'generate_fixes', message: `  ⚠ [${issueIndex}/${issuesToFix.length}] Skipped ${filePath}:${issue.line} (${issue.bug_type}) – file content not found` });
            }
            continue;
        }

        let currentContent = content;
        const fileFixMessages = [];
        const fileFixes = [];

        for (const issue of fileIssues) {
            issueIndex++;
            const remainingMs = passDeadline - Date.now();
            if (remainingMs < 1000) {
                fixes.push({
                    file: filePath, line: issue.line, bug_type: issue.bug_type,
                    description: issue.description, source: issue.source || 'unknown', commitMessage: '',
                    status: 'deferred', explanation: 'Fix pass time budget reached; deferred to a later run.',
                });
                onProgress?.({ stage: 'generate_fixes', message: `  ⏭ [${issueIndex}/${issuesToFix.length}] Deferred ${filePath}:${issue.line} — fix pass time budget reached` });
                continue;
            }
            onProgress?.({ stage: 'generate_fixes', message: `  ⚙ [${issueIndex}/${issuesToFix.length}] Synthesizing fix for ${issue.bug_type} at ${filePath}:${issue.line}...` });
            try {
                const fix = await fixAgent.generateFix(issue, currentContent, {
                    timeoutMs: Math.min(FIX_REQUEST_TIMEOUT_MS, remainingMs),
                });
                if (fix.success && fix.fixedCode && fix.fixedCode !== currentContent) {
                    currentContent = fix.fixedCode;
                    fileFixMessages.push(fix.commitMessage);
                    const fixRecord = {
                        file: filePath, line: issue.line, bug_type: issue.bug_type,
                        description: issue.description, source: issue.source || 'unknown', commitMessage: fix.commitMessage,
                        status: 'applied', explanation: fix.explanation, provider: fix.provider || 'unknown',
                        providerCode: fix.providerCode || null,
                    };
                    fixes.push(fixRecord);
                    fileFixes.push(fixRecord);
                    onProgress?.({ stage: 'generate_fixes', message: `  ✓ [${issueIndex}/${issuesToFix.length}] Patch generated for ${issue.bug_type} at ${filePath}:${issue.line} via ${fix.provider || 'unknown'}` });
                } else {
                    fixes.push({
                        file: filePath, line: issue.line, bug_type: issue.bug_type,
                        description: issue.description, source: issue.source || 'unknown', commitMessage: '', status: 'unfixable',
                        explanation: fix.explanation || fix.providerMessage || 'No safe patch generated',
                        provider: fix.provider || 'unknown', providerCode: fix.providerCode || null,
                    });
                    onProgress?.({ stage: 'generate_fixes', message: `  ⚠ [${issueIndex}/${issuesToFix.length}] Unfixable ${issue.bug_type} at ${filePath}:${issue.line} (${fix.explanation || 'No safe patch generated'})` });
                }
            } catch (error) {
                fixes.push({
                    file: filePath, line: issue.line, bug_type: issue.bug_type,
                    description: issue.description, source: issue.source || 'unknown', commitMessage: '', status: 'error', explanation: error.message,
                });
                onProgress?.({ stage: 'generate_fixes', message: `  ✗ [${issueIndex}/${issuesToFix.length}] Error on ${issue.bug_type} at ${filePath}:${issue.line}: ${error.message}` });
            }
        }

        // Stash modified content for apply_commit
        if (currentContent !== content && fileFixMessages.length > 0 && fileFixes.length > 0) {
            const commitGroupId = `${filePath}:${state.retry_count}:${issueIndex}`;
            for (const fix of fileFixes) {
                fix._commitGroupId = commitGroupId;
            }
            const commitOwner = fileFixes[fileFixes.length - 1];
            commitOwner._pendingCommit = {
                    commitGroupId,
                    filePath,
                    content: currentContent,
                    message: fileFixMessages.length === 1
                        ? fileFixMessages[0]
                        : `[AI-AGENT] Fix ${fileFixMessages.length} issues in ${filePath}`,
            };
        }
    }

    const generatedCount = fixes.filter((f) => f.status === 'applied').length;
    const unfixableCount = fixes.filter((f) => f.status === 'unfixable' || f.status === 'error').length;
    const deferredCount = fixes.filter((f) => f.status === 'deferred').length;
    onProgress?.({ stage: 'generate_fixes', message: `Finished fix synthesis: ${generatedCount} patches generated, ${unfixableCount} unfixable, ${deferredCount} deferred.` });

    return {
        fixes_applied: fixes,
        logs: [{
            stage: 'generate_fixes',
            message: `Generated ${generatedCount} fixes`,
            timestamp: new Date().toISOString(),
        }],
    };
}

/**
 * Node: apply_commit
 * Commits generated patches and records whether each patch was actually
 * accepted by GitHub. A generated patch is not an applied fix until this
 * step succeeds.
 */

async function applyCommit(state) {
    const { _services: svc } = state;
    const { branchManager, onProgress } = svc;

    // Find fixes with pending commits
    const pendingCommits = state.fixes_applied
        .filter((fix) => fix._pendingCommit)
        .map((fix) => ({ fix, commit: fix._pendingCommit }));

    if (pendingCommits.length === 0) {
        onProgress?.({ stage: 'apply_commit', message: 'No file commits needed' });
        return {
            logs: [{ stage: 'apply_commit', message: 'No commits to apply', timestamp: new Date().toISOString() }],
        };
    }

    onProgress?.({ stage: 'apply_commit', message: `Committing patches across ${pendingCommits.length} files to ${state.ai_branch}...` });

    let committedCount = 0;
    for (const { fix, commit } of pendingCommits) {
        try {
            await branchManager.commitFile(
                state.ai_branch,
                commit.filePath,
                commit.content,
                commit.message,
            );
            const groupFixes = state.fixes_applied.filter((candidate) => candidate._commitGroupId === commit.commitGroupId);
            for (const groupFix of groupFixes) {
                groupFix.commitStatus = 'committed';
                delete groupFix._commitGroupId;
            }
            delete fix._pendingCommit;
            committedCount += 1;
            onProgress?.({ stage: 'apply_commit', message: `  ✓ Committed ${commit.filePath} (${groupFixes.length} fixes): "${commit.message}"` });
        } catch (error) {
            console.error(`[apply_commit] Commit error for ${commit.filePath}:`, error.message);
            const groupFixes = state.fixes_applied.filter((candidate) => candidate._commitGroupId === commit.commitGroupId);
            for (const groupFix of groupFixes) {
                groupFix.status = 'commit_failed';
                groupFix.commitStatus = 'failed';
                delete groupFix._commitGroupId;
                groupFix.explanation = `Commit failed: ${error.message}`;
            }
            delete fix._pendingCommit;
            fix.explanation = `Commit failed: ${error.message}`;
            onProgress?.({ stage: 'apply_commit', message: `  ✗ Commit failed for ${commit.filePath} (${groupFixes.length} fixes): ${error.message}` });
        }
    }

    return {
        logs: [{
            stage: 'apply_commit',
            message: `Committed ${committedCount} of ${pendingCommits.length} files to ${state.ai_branch}`,
            timestamp: new Date().toISOString(),
        }],
    };
}

/**
 * Node: push_branch
 * Creates or updates the healing PR only when at least one patch was
 * committed successfully.
 */

async function pushBranch(state) {
    const { _services: svc } = state;
    const { prCreator, onProgress } = svc;

    const appliedCount = state.fixes_applied.filter((f) => f.status === 'applied' && f.commitStatus === 'committed').length;
    if (appliedCount === 0) {
        return {
            ci_status: 'SKIPPED',
            logs: [{ stage: 'push_branch', message: 'No fixes to push', timestamp: new Date().toISOString() }],
        };
    }

    onProgress?.({ stage: 'push_branch', message: 'Creating Pull Request...' });

    // Sanitize issues and fixes to prevent null/undefined crashes in PR body
    const safeIssues = state.issues.map(i => ({
        ...i,
        file: i.file || 'unknown',
        line: i.line || 0,
        bug_type: i.bug_type || 'UNKNOWN',
        description: (i.description || 'No description').replace(/\|/g, '\\|'),
    }));
    const safeFixes = state.fixes_applied.map(f => ({
        ...f,
        file: f.file || 'unknown',
        bug_type: f.bug_type || 'UNKNOWN',
        commitMessage: (f.commitMessage || `[AI-AGENT] Fix in ${f.file || 'unknown'}`).replace(/\|/g, '\\|'),
    }));

    try {
        const { prUrl, prNumber } = await prCreator.createPR(
            state.ai_branch,
            state.default_branch,
            {
                issues: safeIssues,
                fixes: safeFixes,
                retryCount: state.retry_count,
                ciStatus: 'PENDING',
            },
        );

        onProgress?.({ stage: 'push_branch', message: `PR created: ${prUrl}` });

        return {
            pr_url: prUrl,
            pr_number: prNumber,
            logs: [{ stage: 'push_branch', message: `PR #${prNumber} created`, timestamp: new Date().toISOString() }],
        };
    } catch (error) {
        console.error(`[push_branch] PR creation failed:`, error.message, error.status, error.response?.data);
        onProgress?.({ stage: 'push_branch', message: `⚠️ PR creation failed: ${error.message}` });

        // Retry once with a truncated body (GitHub has 65536 char body limit)
        try {
            const truncatedIssues = safeIssues.slice(0, 30);
            const truncatedFixes = safeFixes.filter(f => f.status === 'applied').slice(0, 20);

            const { prUrl, prNumber } = await prCreator.createPR(
                state.ai_branch,
                state.default_branch,
                {
                    issues: truncatedIssues,
                    fixes: truncatedFixes,
                    retryCount: state.retry_count,
                    ciStatus: 'PENDING',
                },
            );

            onProgress?.({ stage: 'push_branch', message: `PR created (truncated body): ${prUrl}` });
            return {
                pr_url: prUrl,
                pr_number: prNumber,
                logs: [{ stage: 'push_branch', message: `PR #${prNumber} created (retry with truncated body)`, timestamp: new Date().toISOString() }],
            };
        } catch (retryError) {
            console.error(`[push_branch] PR retry also failed:`, retryError.message);
            onProgress?.({ stage: 'push_branch', message: `❌ PR creation failed after retry: ${retryError.message}` });
            return {
                ci_status: 'SKIPPED',
                logs: [{ stage: 'push_branch', message: `PR creation failed: ${error.message}`, timestamp: new Date().toISOString() }],
            };
        }
    }
}

/**
 * Node: monitor_ci
 * Uses CIAgent to poll GitHub Checks API.
 */
async function monitorCI(state) {
    const { _services: svc } = state;
    const { ciAgent, branchManager, onProgress } = svc;

    if (state.ci_status === 'SKIPPED' || !state.pr_number) {
        onProgress?.({ stage: 'monitor_ci', message: 'No committed PR patch to verify — skipping CI monitoring' });
        return {
            ci_status: 'SKIPPED',
            ci_timeline: [{
                iteration: state.retry_count,
                timestamp: new Date().toISOString(),
                status: 'SKIPPED',
                message: 'No committed PR patch was available for CI verification',
            }],
            logs: [{ stage: 'monitor_ci', message: 'CI monitoring skipped', timestamp: new Date().toISOString() }],
        };
    }

    // Check if CI is configured
    const hasCi = await ciAgent.hasCIConfigured(state.ai_branch);
    if (!hasCi) {
        onProgress?.({ stage: 'monitor_ci', message: 'No CI/CD configured — skipping' });
        return {
            ci_status: 'NO_CI',
            ci_timeline: [{
                iteration: state.retry_count,
                timestamp: new Date().toISOString(),
                status: 'NO_CI',
                message: 'No CI checks configured',
            }],
            logs: [{ stage: 'monitor_ci', message: 'No CI configured', timestamp: new Date().toISOString() }],
        };
    }

    const newAttempt = state.ci_attempt + 1;
    const newRetry = Math.max(0, newAttempt - 1);
    onProgress?.({ stage: 'monitor_ci', message: `CI check attempt ${newAttempt}/5...` });

    const commitSha = await branchManager.getLatestCommitSha(state.ai_branch);
    const ciResult = await ciAgent.waitForChecks(commitSha, 300000);

    const timeline = [{
        iteration: newAttempt,
        timestamp: new Date().toISOString(),
        status: ciResult.status,
        checks: ciResult.checks,
        commitSha: commitSha.substring(0, 7),
    }];

    // If CI failed, convert failure logs to new issues for retry
    let newIssues = state.issues;
    if (ciResult.status === 'FAILED' && ciResult.failureLogs?.length > 0) {
        const ciIssues = ciResult.failureLogs
            .filter((log) => log.file && log.file !== 'unknown')
            .map((log) => ({
                file: log.file, line: log.line || 0,
                bug_type: classifyCIFailure(log),
                description: log.message, code_snippet: '', source: 'ci',
            }));
        newIssues = ciIssues.length > 0 ? ciIssues : state.issues;
    }

    onProgress?.({
        stage: 'monitor_ci',
        message: ciResult.status === 'PASSED'
            ? `✅ CI passed on attempt ${newRetry}!`
            : `❌ CI failed (attempt ${newAttempt}/5)`,
    });

    return {
        retry_count: newRetry,
        ci_attempt: newAttempt,
        ci_status: ciResult.status,
        ci_timeline: timeline,
        issues: newIssues,
        logs: [{
            stage: 'monitor_ci',
            message: `CI ${ciResult.status} (attempt ${newRetry})`,
            timestamp: new Date().toISOString(),
        }],
    };
}

/**
 * Node: update_pr
 * Updates PR body with final status after completion.
 */
async function updatePR(state) {
    const { _services: svc } = state;
    const { prCreator, onProgress } = svc;

    if (state.pr_number) {
        try {
            await prCreator._updatePRBody(state.pr_number, {
                issues: state.issues,
                fixes: state.fixes_applied,
                retryCount: state.retry_count,
                ciStatus: state.ci_status,
            });
            onProgress?.({ stage: 'update_pr', message: `Updated PR #${state.pr_number} with final healing summary` });
        } catch (e) {
            console.error('[updatePR] Failed to update PR body:', e.message);
        }
    }

    const applied = state.fixes_applied.filter(f => f.status === 'applied').length;
    onProgress?.({ stage: 'complete', message: `Autonomous heal completed. ${applied} fixes applied. CI: ${state.ci_status}` });

    return {
        logs: [{
            stage: 'end',
            message: `Healing complete – CI: ${state.ci_status}, Retries: ${state.retry_count}`,
            timestamp: new Date().toISOString(),
        }],
    };
}

function retryDecision(state) {
    // If no CI or CI passed → end
    if (state.ci_status === 'PASSED' || state.ci_status === 'NO_CI' || state.ci_status === 'SKIPPED') {
        return 'update_pr';
    }

    // If CI failed and retries remain → go back to generate_fixes
    if (state.ci_status === 'FAILED' && state.ci_attempt < 5) {
        return 'generate_fixes';
    }

    // Max retries exhausted → end
    return 'update_pr';
}

// ===========================================================
// 4. GRAPH CONSTRUCTION
// ===========================================================

/**
 * Build the LangGraph StateGraph for healing orchestration.
 * Returns a compiled graph ready to .invoke()
 */
export function buildHealingGraph() {
    const graph = new StateGraph(HealingState)
        // Add all nodes
        .addNode('analyze_repo', analyzeRepo)
        .addNode('generate_fixes', generateFixes)
        .addNode('apply_commit', applyCommit)
        .addNode('push_branch', pushBranch)
        .addNode('monitor_ci', monitorCI)
        .addNode('update_pr', updatePR)

        // Define edges — strict linear flow with retry loop
        .addEdge(START, 'analyze_repo')
        .addEdge('analyze_repo', 'generate_fixes')
        .addEdge('generate_fixes', 'apply_commit')
        .addEdge('apply_commit', 'push_branch')
        .addEdge('push_branch', 'monitor_ci')

        // Conditional edge: retry or end
        .addConditionalEdges('monitor_ci', retryDecision, {
            generate_fixes: 'generate_fixes',
            update_pr: 'update_pr',
        })

        .addEdge('update_pr', END);

    return graph.compile();
}

// ===========================================================
// HELPER
// ===========================================================

function classifyCIFailure(log) {
    const msg = (log.message || '').toLowerCase();
    if (msg.includes('syntax')) return 'SYNTAX';
    if (msg.includes('import') || msg.includes('module')) return 'IMPORT';
    if (msg.includes('type') || msg.includes('undefined')) return 'TYPE_ERROR';
    if (msg.includes('indent') || msg.includes('whitespace')) return 'INDENTATION';
    if (msg.includes('lint')) return 'LINTING';
    return 'LOGIC';
}
