/**
 * GET /api/repo-heal/results — Fetch stored healing results
 * POST /api/repo-heal/results — Store healing results
 * 
 * Uses an in-memory store for now (can be extended to DB).
 */

import { getServerSession } from 'next-auth';
import { authOptions } from '../../auth/[...nextauth]/route';

// In-memory results store (persists during server runtime)
const resultsStore = new Map();

export async function POST(request) {
    try {
        const session = await getServerSession(authOptions);
        if (!session?.user?.githubId) {
            return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const body = await request.json();
        const id = body.id || `heal-${Date.now()}`;
        const ownerId = String(session.user.githubId);
        
        resultsStore.set(id, {
            ...body,
            ownerId,
            storedAt: new Date().toISOString(),
        });

        return Response.json({ success: true, id });
    } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
    }
}

export async function GET(request) {
    const session = await getServerSession(authOptions);
    if (!session?.user?.githubId) {
        return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (id) {
        const result = resultsStore.get(id);
        if (!result || result.ownerId !== String(session.user.githubId)) {
            return Response.json({ error: 'Result not found' }, { status: 404 });
        }
        const { ownerId, ...safeResult } = result;
        return Response.json(safeResult);
    }

    // Return all results
    const all = Array.from(resultsStore.entries())
        .filter(([, data]) => data.ownerId === String(session.user.githubId))
        .map(([resultId, data]) => {
            const { ownerId, ...safeData } = data;
            return { id: resultId, ...safeData };
        });
    return Response.json(all);
}
