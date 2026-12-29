import test from 'node:test';
import assert from 'node:assert/strict';
import { buildHealingGraph } from '../lib/repo-healer/agents/langgraph-orchestrator.js';
import { BranchManager } from '../lib/repo-healer/branch-manager.js';

function scenario({ commitFails = false, ciFails = false, unfixable = false } = {}) {
    const calls = { commits: [], prs: 0, ci: 0, events: [] };
    const services = {
        fixAgent: { generateFix: async () => ({ success: !unfixable, fixedCode: 'const value = 2;', commitMessage: '[AI-AGENT] fix', explanation: 'Test patch' }) },
        branchManager: {
            getFileContent: async () => 'const value = 1;',
            commitFile: async (...args) => { calls.commits.push(args); if (commitFails) throw new Error('Permission denied'); return 'abcdef123'; },
            getLatestCommitSha: async () => 'abcdef123',
        },
        ciAgent: {
            hasCIConfigured: async () => true,
            waitForChecks: async () => {
                calls.ci++;
                return { status: ciFails && calls.ci === 1 ? 'FAILED' : 'PASSED', checks: [], failureLogs: [{ file: 'src/main.js', line: 1, message: 'Assertion failed' }] };
            },
        },
        prCreator: { createPR: async () => { calls.prs++; return { prUrl: 'https://github.com/example/demo/pull/1', prNumber: 1 }; }, _updatePRBody: async () => {} },
        onProgress: event => calls.events.push(event),
    };
    return { calls, input: { ai_branch: 'test', default_branch: 'main', issues: [{ file: 'src/main.js', line: 1, bug_type: 'LOGIC', source: 'ast', description: 'Test issue' }], _services: services } };
}

test('graph constructs and counts a fix only after successful commit', async () => {
    const { calls, input } = scenario();
    const result = await buildHealingGraph().invoke(input);
    assert.equal(calls.commits.length, 1);
    assert.equal(calls.prs, 1);
    assert.equal(result.fixes_applied.filter(f => f.status === 'applied').length, 1);
    assert.equal(result.retry_count, 0);
    assert.equal(result.ci_status, 'PASSED');
    assert.ok(!JSON.stringify(result.fixes_applied).includes('_pendingCommit'));
});

test('failed commits are not applied, do not create a PR and do not run CI', async () => {
    const { calls, input } = scenario({ commitFails: true });
    const result = await buildHealingGraph().invoke(input);
    assert.equal(result.fixes_applied[0].status, 'commit_failed');
    assert.equal(calls.prs, 0);
    assert.equal(calls.ci, 0);
    assert.equal(result.ci_status, 'SKIPPED');
});

test('unfixable issues remain visible without claiming CI verification', async () => {
    const { calls, input } = scenario({ unfixable: true });
    const result = await buildHealingGraph().invoke(input);
    assert.equal(result.fixes_applied[0].status, 'unfixable');
    assert.equal(calls.commits.length, 0);
    assert.equal(calls.ci, 0);
});

test('retry commits only new patches and preserves earlier receipts', async () => {
    const { calls, input } = scenario({ ciFails: true });
    const result = await buildHealingGraph().invoke(input);
    assert.equal(calls.commits.length, 2);
    assert.equal(result.fixes_applied.length, 2);
    assert.equal(result.retry_count, 1);
    assert.equal(result.ci_status, 'PASSED');
});

test('committing one file marks every generated fix in that file as committed', async () => {
    const commits = [];
    let fixCall = 0;
    const result = await buildHealingGraph().invoke({
        ai_branch: 'test',
        default_branch: 'main',
        issues: [
            { file: 'src/main.js', line: 1, bug_type: 'LOGIC', source: 'ast', description: 'First issue' },
            { file: 'src/main.js', line: 2, bug_type: 'LOGIC', source: 'ast', description: 'Second issue' },
        ],
        _services: {
            fixAgent: {
                generateFix: async () => ({
                    success: true,
                    fixedCode: ++fixCall === 1
                        ? 'const first = 2;\nconst second = 1;'
                        : 'const first = 2;\nconst second = 2;',
                    commitMessage: '[AI-AGENT] fix',
                    explanation: 'Test patch',
                }),
            },
            branchManager: {
                getFileContent: async () => 'const first = 1;\nconst second = 1;',
                commitFile: async (...args) => { commits.push(args); return 'abcdef123'; },
                getLatestCommitSha: async () => 'abcdef123',
            },
            ciAgent: { hasCIConfigured: async () => false },
            prCreator: { createPR: async () => ({ prUrl: null, prNumber: null }), _updatePRBody: async () => {} },
            onProgress: () => {},
        },
    });

    assert.equal(commits.length, 1);
    assert.equal(result.fixes_applied.filter((fix) => fix.commitStatus === 'committed').length, 2);
});

test('normalizes Windows paths before calling the GitHub contents API', () => {
    const manager = new BranchManager('owner', 'repo', null);
    const windowsPath = ['backend', 'alembic', 'env.py'].join(String.fromCharCode(92));
    assert.equal(manager._normalizeRepoPath(windowsPath), 'backend/alembic/env.py');
});
