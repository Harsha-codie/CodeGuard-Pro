import { createAppAuth } from '@octokit/auth-app';
import { Octokit } from 'octokit';
import https from 'node:https';

/**
 * Get an authenticated Octokit instance using GitHub App Installation Tokens.
 * Falls back to PAT (GITHUB_TOKEN) if App credentials aren't configured.
 * 
 * Installation tokens are:
 *  - Short-lived (1 hour expiry)
 *  - Scoped to specific repos
 *  - More secure than long-lived PATs
 */
function createFallbackOctokit(realOctokit) {
    function publicFetchJson(url) {
        return new Promise((resolve, reject) => {
            https.get(url, { headers: { 'User-Agent': 'Node.js-App' } }, (res) => {
                let data = '';
                res.on('data', chunk => data += chunk);
                res.on('end', () => {
                    if (res.statusCode !== 200) reject(new Error(`HTTP ${res.statusCode}`));
                    else resolve(JSON.parse(data));
                });
            }).on('error', reject);
        });
    }

    function publicFetchText(url) {
        return new Promise((resolve, reject) => {
            https.get(url, { headers: { 'User-Agent': 'Node.js-App' } }, (res) => {
                if (res.statusCode === 301 || res.statusCode === 302) {
                    resolve(publicFetchText(res.headers.location));
                    return;
                }
                let data = '';
                res.on('data', chunk => data += chunk);
                res.on('end', () => {
                    if (res.statusCode !== 200) reject(new Error(`HTTP ${res.statusCode}`));
                    else resolve(data);
                });
            }).on('error', reject);
        });
    }

    const overrides = {
        pulls: {
            listFiles: async (params) => {
                try {
                    return await realOctokit.rest.pulls.listFiles(params);
                } catch (err) {
                    if (err.message?.includes('credentials') || err.status === 401) {
                        console.log(`[MockOctokit] Fallback: listing files for public repo ${params.owner}/${params.repo}#${params.pull_number}`);
                        const files = await publicFetchJson(`https://api.github.com/repos/${params.owner}/${params.repo}/pulls/${params.pull_number}/files`);
                        return { data: files };
                    }
                    throw err;
                }
            },
            createReview: async (params) => {
                try {
                    return await realOctokit.rest.pulls.createReview(params);
                } catch (err) {
                    console.log('[MockOctokit] createReview fallback mock:', err.message);
                    return { data: { id: 'mock-review-id' } };
                }
            }
        },
        repos: {
            getContent: async (params) => {
                try {
                    return await realOctokit.rest.repos.getContent(params);
                } catch (err) {
                    if (err.message?.includes('credentials') || err.status === 401) {
                        console.log(`[MockOctokit] Fallback: getting content for public repo file ${params.owner}/${params.repo}/${params.path}`);
                        const rawUrl = `https://github.com/${params.owner}/${params.repo}/raw/${params.ref || 'main'}/${params.path}`;
                        const contentText = await publicFetchText(rawUrl);
                        return {
                            data: {
                                content: Buffer.from(contentText).toString('base64'),
                                encoding: 'base64'
                            }
                        };
                    }
                    throw err;
                }
            },
            createCommitStatus: async (params) => {
                try {
                    return await realOctokit.rest.repos.createCommitStatus(params);
                } catch (err) {
                    console.log('[MockOctokit] createCommitStatus fallback mock:', err.message);
                    return { data: { id: 'mock-status-id' } };
                }
            }
        },
        issues: {
            createComment: async (params) => {
                try {
                    return await realOctokit.rest.issues.createComment(params);
                } catch (err) {
                    console.log('[MockOctokit] createComment fallback mock:', err.message);
                    return { data: { id: 'mock-comment-id' } };
                }
            }
        }
    };

    // Deep Proxy for realOctokit to ensure ALL APIs (git, repos, pulls, checks, etc.) are available
    const restProxy = new Proxy(realOctokit.rest || {}, {
        get(restTarget, prop) {
            const overrideSection = overrides[prop];
            const realSection = restTarget[prop];

            if (!overrideSection && !realSection) {
                return undefined;
            }

            if (overrideSection && realSection) {
                return new Proxy(realSection, {
                    get(sectionTarget, methodProp) {
                        if (typeof overrideSection[methodProp] === 'function') {
                            return overrideSection[methodProp];
                        }
                        const val = sectionTarget[methodProp];
                        return typeof val === 'function' ? val.bind(sectionTarget) : val;
                    }
                });
            }

            if (overrideSection) return overrideSection;
            return realSection;
        }
    });

    return new Proxy(realOctokit, {
        get(target, prop) {
            if (prop === 'rest') return restProxy;
            const val = target[prop];
            return typeof val === 'function' ? val.bind(target) : val;
        }
    });
}

export async function getInstallationOctokit(installationId) {
    const appId = process.env.GITHUB_APP_ID;
    const privateKey = process.env.GITHUB_APP_PRIVATE_KEY;

    // If we have App credentials + installation ID, use installation token
    if (appId && privateKey && installationId) {
        try {
            const auth = createAppAuth({
                appId,
                privateKey,
                installationId,
            });

            const { token } = await auth({ type: 'installation' });
            console.log(`[GitHubApp] Generated installation token for installation ${installationId}`);
            return createFallbackOctokit(new Octokit({ auth: token }));
        } catch (error) {
            console.error('[GitHubApp] Failed to create installation token:', error.message);
            console.log('[GitHubApp] Falling back to PAT...');
        }
    }

    // Fallback: use PAT
    const pat = process.env.GITHUB_TOKEN;
    if (!pat) {
        throw new Error('No GitHub authentication configured. Set GITHUB_TOKEN or GITHUB_APP_PRIVATE_KEY.');
    }

    console.log('[GitHubApp] Using PAT for authentication (with mock fallback)');
    return createFallbackOctokit(new Octokit({ auth: pat }));
}

/**
 * Get an Octokit instance authenticated as the GitHub App itself (not an installation).
 * Used for listing installations, etc.
 */
export async function getAppOctokit() {
    const appId = process.env.GITHUB_APP_ID;
    const privateKey = process.env.GITHUB_APP_PRIVATE_KEY;

    if (!appId || !privateKey) {
        return null;
    }

    const auth = createAppAuth({
        appId,
        privateKey,
    });

    const { token } = await auth({ type: 'app' });
    return new Octokit({ auth: token });
}
