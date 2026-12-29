/**
 * POST /api/repo-heal — Autonomous Repository Healing Endpoint
 * 
 * Input: { repo_url, team_name, leader_name }
 * Output: Streaming progress events + final results.json
 * 
 * This is SEPARATE from the PR review webhook.
 * PR review remains untouched at /api/github/webhook
 */

import { RepoHealerEngine } from '../../../lib/repo-healer/index';
import { getServerSession } from 'next-auth';
import { authOptions } from '../auth/[...nextauth]/route';

export const maxDuration = 300; // 5 min max for serverless (Vercel)
export const dynamic = 'force-dynamic';

export async function POST(request) {
    try {
        const session = await getServerSession(authOptions);
        if (!session?.user?.githubId) {
            return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const body = await request.json();
        const { repo_url, team_name, leader_name } = body;

        // Validate input
        if (!repo_url || !team_name || !leader_name) {
            return Response.json(
                { error: 'Missing required fields: repo_url, team_name, leader_name' },
                { status: 400 }
            );
        }

        // Validate GitHub URL before handing it to the clone pipeline.
        let repoUrl;
        try {
            repoUrl = new URL(repo_url);
        } catch {
            repoUrl = null;
        }

        if (!repoUrl || !['github.com', 'www.github.com'].includes(repoUrl.hostname.toLowerCase()) ||
            !/^\/[^/]+\/[^/]+\/?$/.test(repoUrl.pathname.replace(/\.git\/?$/, ''))) {
            return Response.json(
                { error: 'Enter a valid GitHub repository URL such as https://github.com/owner/repository' },
                { status: 400 }
            );
        }

        console.log(`[RepoHeal API] Starting healing for ${repo_url}`);
        console.log(`[RepoHeal API] Team: ${team_name}, Leader: ${leader_name}`);

        // Create engine
        const engine = new RepoHealerEngine({
            repoUrl: repo_url,
            teamName: team_name,
            leaderName: leader_name,
        });

        // Use Server-Sent Events for real-time progress
        const encoder = new TextEncoder();
        let closed = false;
        let heartbeatTimer = null;
        const stream = new ReadableStream({
            async start(controller) {
                const safeEnqueue = (chunk) => {
                    if (closed) return;
                    try {
                        controller.enqueue(encoder.encode(chunk));
                    } catch {
                        closed = true;
                        if (heartbeatTimer) {
                            clearInterval(heartbeatTimer);
                            heartbeatTimer = null;
                        }
                    }
                };
                const safeClose = () => {
                    if (heartbeatTimer) {
                        clearInterval(heartbeatTimer);
                        heartbeatTimer = null;
                    }
                    if (closed) return;
                    closed = true;
                    try {
                        controller.close();
                    } catch {
                        // Stream already closed by client/runtime
                    }
                };

                safeEnqueue(': repo-heal stream connected\n\n');
                heartbeatTimer = setInterval(() => {
                    safeEnqueue(': keep-alive\n\n');
                }, 10000);

                // Send progress events
                engine.onProgress((event) => {
                    safeEnqueue(`data: ${JSON.stringify(event)}\n\n`);
                });

                try {
                    // Run the healing pipeline
                    const results = await engine.run();

                    // Send final results
                    safeEnqueue(`data: ${JSON.stringify({ stage: 'result', results: compactResultsForClient(results) })}\n\n`);
                    safeClose();
                } catch (error) {
                    safeEnqueue(`data: ${JSON.stringify({
                        stage: 'error',
                        message: error.message,
                        results: compactResultsForClient(engine.results),
                    })}\n\n`);
                    safeClose();
                }
            },
            cancel() {
                closed = true;
                if (heartbeatTimer) {
                    clearInterval(heartbeatTimer);
                    heartbeatTimer = null;
                }
            },
        });

        return new Response(stream, {
            headers: {
                'Content-Type': 'text/event-stream',
                'Cache-Control': 'no-cache, no-transform',
                'X-Accel-Buffering': 'no',
                Connection: 'keep-alive',
            },
        });

    } catch (error) {
        console.error('[RepoHeal API] Error:', error);
        return Response.json(
            { error: error.message || 'Internal server error' },
            { status: 500 }
        );
    }
}

function compactResultsForClient(results) {
    const issueLimit = 400;
    const logLimit = 300;
    const issues = Array.isArray(results?.issues) ? results.issues : [];
    const logs = Array.isArray(results?.logs) ? results.logs : [];

    return {
        ...results,
        issues: issues.slice(0, issueLimit),
        issues_truncated: issues.length > issueLimit,
        issues_total: issues.length,
        issue_sample_limit: issueLimit,
        issue_summary: results?.issue_summary || null,
        logs: logs.slice(-logLimit),
        logs_truncated: logs.length > logLimit,
    };
}

/**
 * GET /api/repo-heal — Get last healing result (polling fallback)
 */
export async function GET() {
    return Response.json({
        status: 'ready',
        mode: 'repo_heal',
        description: 'POST with { repo_url, team_name, leader_name } to start healing',
    });
}
