const http = require('https');
const localHttp = require('http');

const prNumber = parseInt(process.argv[2] || '38', 10);
const repoOwner = process.argv[3] || 'Harsha-codie';
const repoName = process.argv[4] || 'practicee';

console.log(`\n==================================================`);
console.log(`🔍 Fetching PR #${prNumber} from ${repoOwner}/${repoName}...`);
console.log(`==================================================\n`);

function fetchJson(url) {
    return new Promise((resolve, reject) => {
        const options = {
            headers: {
                'User-Agent': 'CodeGuard-Local-Trigger'
            }
        };
        http.get(url, options, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                if (res.statusCode !== 200) {
                    reject(new Error(`GitHub API returned HTTP ${res.statusCode}: ${data}`));
                } else {
                    resolve(JSON.parse(data));
                }
            });
        }).on('error', reject);
    });
}

async function trigger() {
    try {
        const pr = await fetchJson(`https://api.github.com/repos/${repoOwner}/${repoName}/pulls/${prNumber}`);
        
        console.log(`Found PR #${pr.number}: "${pr.title}"`);
        console.log(`Branch: ${pr.head.ref} (${pr.head.sha.substring(0, 7)})`);
        console.log(`Sending webhook event to local CodeGuard at http://localhost:3000/api/github/webhook...\n`);

        const payload = JSON.stringify({
            action: 'opened',
            pull_request: {
                number: pr.number,
                head: {
                    sha: pr.head.sha,
                    ref: pr.head.ref
                },
                base: {
                    sha: pr.base.sha
                }
            },
            repository: {
                full_name: `${repoOwner}/${repoName}`,
                name: repoName,
                owner: {
                    login: repoOwner
                }
            }
        });

        const req = localHttp.request({
            hostname: 'localhost',
            port: 3000,
            path: '/api/github/webhook',
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(payload),
                'X-GitHub-Event': 'pull_request',
                'X-GitHub-Delivery': 'trigger-' + Date.now()
            }
        }, (res) => {
            let body = '';
            res.on('data', chunk => body += chunk);
            res.on('end', () => {
                console.log(`CodeGuard Response [HTTP ${res.statusCode}]:`);
                try {
                    console.log(JSON.stringify(JSON.parse(body), null, 2));
                } catch {
                    console.log(body);
                }
                console.log(`\n✅ Done! Check PR #${prNumber} on GitHub: https://github.com/${repoOwner}/${repoName}/pull/${prNumber}`);
            });
        });

        req.on('error', (err) => {
            console.error('Error connecting to localhost:3000:', err.message);
            console.log('Make sure the Next.js server is running (npm run dev)');
        });

        req.write(payload);
        req.end();

    } catch (err) {
        console.error('Failed to trigger PR analysis:', err.message);
    }
}

trigger();
