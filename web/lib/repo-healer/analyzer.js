/**
 * RepoAnalyzer — Runs AST analysis on an entire repository
 * 
 * Uses the existing AST engine to scan all supported files
 * and classify issues into the required bug types:
 * LINTING, SYNTAX, LOGIC, TYPE_ERROR, IMPORT, INDENTATION
 */

import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative, extname } from 'path';
import { execSync } from 'child_process';
import vm from 'vm';

// Supported file extensions mapped to languages
const EXTENSION_MAP = {
    '.js': 'javascript',
    '.jsx': 'javascript',
    '.mjs': 'javascript',
    '.ts': 'typescript',
    '.tsx': 'typescript',
    '.py': 'python',
    '.java': 'java',
    '.go': 'go',
    '.c': 'c',
    '.h': 'c',
};

// Directories to skip during analysis
const SKIP_DIRS = new Set([
    'node_modules', '.git', 'dist', 'build', '__pycache__',
    '.venv', 'venv', '.tox', '.mypy_cache', '.pytest_cache',
    'coverage', '.next', '.nuxt', 'vendor', 'target', 'out',
    '.idea', '.vscode', '.gradle', 'bin', 'obj',
]);

export class RepoAnalyzer {
    constructor(repoPath) {
        this.repoPath = repoPath;
        this.astEngine = null;
        this.engineMode = 'uninitialized';
        this.diagnostics = {
            status: 'pending',
            engine: 'unknown',
            astAvailable: false,
            filesDiscovered: 0,
            filesScanned: 0,
            astFiles: 0,
            fallbackFiles: 0,
            syntaxErrors: 0,
            queryFailures: 0,
            issuesDetected: 0,
            errors: [],
            startedAt: null,
            completedAt: null,
            durationMs: 0,
        };
    }

    /**
     * Analyze entire repository and return classified issues
     */
    async analyze() {
        const startedAt = Date.now();
        this.diagnostics = {
            ...this.diagnostics,
            status: 'running',
            startedAt: new Date(startedAt).toISOString(),
            completedAt: null,
            durationMs: 0,
            filesDiscovered: 0,
            filesScanned: 0,
            astFiles: 0,
            fallbackFiles: 0,
            syntaxErrors: 0,
            queryFailures: 0,
            issuesDetected: 0,
            errors: [],
        };

        // Lazy-load AST engine
        await this._initEngine();

        // Discover all source files
        const files = this._discoverFiles();
        this.diagnostics.filesDiscovered = files.length;
        console.log(`[Analyzer] Found ${files.length} source files to analyze`);

        const allIssues = [];

        for (const filePath of files) {
            try {
                this.diagnostics.filesScanned += 1;
                const content = readFileSync(join(this.repoPath, filePath), 'utf-8');
                const ext = extname(filePath);
                const language = EXTENSION_MAP[ext];

                if (!language || !content.trim()) continue;

                // STEP A: Syntax check — try to parse the file
                const syntaxErrors = this._checkSyntax(content, language, filePath);
                this.diagnostics.syntaxErrors += syntaxErrors.length;
                for (const se of syntaxErrors) {
                    allIssues.push(se);
                }

                // STEP B: Run AST/regex analysis
                const result = await this.astEngine.analyze(content, filePath, {
                    categories: ['security', 'best-practice', 'style', 'naming', 'performance'],
                });

                for (const queryError of result.queryErrors || []) {
                    this.diagnostics.queryFailures += 1;
                    this._recordDiagnosticError(
                        filePath,
                        `ast-query:${queryError.ruleId || 'unknown'}`,
                        queryError.message,
                    );
                }

                // If AST engine returned nothing (WASM failed), use regex fallback
                let violations = result.violations || [];
                if (violations.length === 0 && (result.astSupported === false || result.error)) {
                    this.diagnostics.fallbackFiles += 1;
                    if (result.error) {
                        this._recordDiagnosticError(filePath, 'ast', result.error);
                    }
                    violations = this._regexAnalysis(content, filePath);
                } else if (result.astSupported) {
                    this.diagnostics.astFiles += 1;
                }

                if (violations.length > 0) {
                    for (const violation of violations) {
                        allIssues.push({
                            file: filePath,
                            line: violation.line || 0,
                            source: violation.engine === 'ast' ? 'ast' : 'static-analysis',
                            bug_type: this._classifyViolation(violation),
                            description: violation.message || violation.description || 'Issue detected',
                            code_snippet: violation.snippet || this._extractSnippet(content, violation.line),
                            severity: violation.severity || 'WARNING',
                            rule: violation.ruleName || violation.ruleId || 'unknown',
                        });
                    }
                }
            } catch (error) {
                console.warn(`[Analyzer] Error analyzing ${filePath}: ${error.message}`);
                this._recordDiagnosticError(filePath, 'analysis', error.message);
            }
        }

        this.diagnostics.issuesDetected = allIssues.length;
        this.diagnostics.status = this.diagnostics.errors.length > 0 || this.engineMode === 'regex'
            ? 'degraded'
            : 'completed';
        this.diagnostics.engine = this.engineMode;
        this.diagnostics.astAvailable = this.engineMode === 'ast';
        this.diagnostics.completedAt = new Date().toISOString();
        this.diagnostics.durationMs = Date.now() - startedAt;

        console.log(`[Analyzer] Total issues found: ${allIssues.length}`);
        return allIssues;
    }

    /**
     * Initialize the AST engine (lazy load to avoid import issues)
     */
    async _initEngine() {
        if (this.astEngine) return;

        try {
            // Use dynamic import to load the AST engine
            const { analyzeWithAST } = await import('../ast-analyzer.js');
            // Create a wrapper that matches the expected API
            this.astEngine = {
                analyze: async (code, filename, options) => {
                    return analyzeWithAST(code, filename, options);
                },
            };
            this.engineMode = 'ast';
            console.log('[Analyzer] AST engine initialized');
        } catch (error) {
            console.warn('[Analyzer] Failed to load AST engine, using fallback:', error.message);
            this.engineMode = 'regex';
            this._recordDiagnosticError('', 'ast-init', error.message);
            // Fallback: regex-based analysis
            this.astEngine = {
                analyze: async (code, filename) => {
                    return { violations: this._regexAnalysis(code, filename) };
                },
            };
        }
    }

    /**
     * Return a serializable diagnostic snapshot for the Repo Heal UI/API.
     */
    getDiagnostics() {
        return {
            ...this.diagnostics,
            errors: this.diagnostics.errors.map(({ key, ...error }) => ({ ...error })),
        };
    }

    _recordDiagnosticError(file, stage, message) {
        const normalized = String(message || 'Unknown analysis error').replace(/\s+/g, ' ').trim();
        const key = `${file}|${stage}|${normalized}`;
        if (this.diagnostics.errors.some((error) => error.key === key)) return;

        this.diagnostics.errors.push({
            key,
            file: file || null,
            stage,
            message: normalized,
        });
    }

    /**
     * Discover all analyzable source files in the repo
     */
    _discoverFiles() {
        const files = [];

        const walk = (dir, depth = 0) => {
            if (depth > 10) return;
            try {
                const entries = readdirSync(dir);
                for (const entry of entries) {
                    if (SKIP_DIRS.has(entry)) continue;
                    if (entry.startsWith('.') && entry !== '.') continue;

                    const fullPath = join(dir, entry);
                    try {
                        const stat = statSync(fullPath);
                        if (stat.isDirectory()) {
                            walk(fullPath, depth + 1);
                        } else if (stat.isFile()) {
                            const ext = extname(entry);
                            if (EXTENSION_MAP[ext]) {
                                // GitHub API paths always use forward slashes,
                                // even when Repo Heal runs on Windows.
                                const relPath = relative(this.repoPath, fullPath).replace(/\\/g, '/');
                                // Skip test files — we analyze production code
                                if (!this._isTestFile(relPath)) {
                                    files.push(relPath);
                                }
                            }
                        }
                    } catch (e) { /* skip */ }
                }
            } catch (e) { /* skip */ }
        };

        walk(this.repoPath);
        return files;
    }

    /**
     * Check if a file is a test file (skip for static analysis)
     */
    _isTestFile(filePath) {
        const lower = filePath.toLowerCase();
        const base = lower.split('/').pop() || lower;
        return (
            lower.includes('__tests__/') ||
            lower.includes('__test__/') ||
            base.includes('.test.') ||
            base.includes('.spec.') ||
            base.includes('_test.') ||
            base.endsWith('.test.js') ||
            base.endsWith('.test.ts') ||
            base.endsWith('.spec.js') ||
            base.endsWith('.spec.ts') ||
            base.endsWith('_test.py') ||
            base.endsWith('_test.go') ||
            base.startsWith('test_') ||
            lower.includes('/tests/') ||
            lower.includes('/test/fixtures/')
        );
    }

    /**
     * Classify a violation into the required bug type enum
     */
    _classifyViolation(violation) {
        // If category is already a valid bug_type from regex fallback, use it directly
        const validTypes = new Set(['SYNTAX', 'IMPORT', 'TYPE_ERROR', 'INDENTATION', 'LINTING', 'LOGIC']);
        const category = (violation.category || '').toUpperCase();
        if (validTypes.has(category)) {
            return category;
        }

        const msg = (violation.message || violation.description || '').toLowerCase();
        const rule = (violation.ruleName || violation.ruleId || '').toLowerCase();

        // SYNTAX errors
        if (msg.includes('syntax') || msg.includes('unexpected token') || msg.includes('parsing error')) {
            return 'SYNTAX';
        }

        // IMPORT issues
        if (msg.includes('import') || msg.includes('require') || msg.includes('module not found') ||
            rule.includes('import') || rule.includes('require')) {
            return 'IMPORT';
        }

        // TYPE_ERROR
        if (msg.includes('type') || msg.includes('undefined') || msg.includes('null reference') ||
            msg.includes('incompatible') || category.includes('type')) {
            return 'TYPE_ERROR';
        }

        // INDENTATION
        if (msg.includes('indent') || msg.includes('whitespace') || msg.includes('tab') ||
            msg.includes('spacing') || rule.includes('indent')) {
            return 'INDENTATION';
        }

        // LINTING — style/naming/formatting issues
        if (category === 'style' || category === 'naming' || 
            msg.includes('lint') || msg.includes('naming') || msg.includes('convention') ||
            msg.includes('camelcase') || msg.includes('snake_case') || msg.includes('unused')) {
            return 'LINTING';
        }

        // Default: LOGIC (security, performance, best-practice bugs)
        return 'LOGIC';
    }

    /**
     * Extract code snippet around a line number
     */
    _extractSnippet(content, line) {
        if (!line || line <= 0) return '';
        const lines = content.split('\n');
        const start = Math.max(0, line - 2);
        const end = Math.min(lines.length, line + 2);
        return lines.slice(start, end).join('\n');
    }

    /**
     * Fallback regex-based analysis when AST engine is unavailable
     */
    _regexAnalysis(code, filename) {
        const violations = [];
        const lines = code.split('\n');

        const patterns = [
            // Security
            { regex: /eval\s*\(/, msg: 'Use of eval() is dangerous — allows arbitrary code execution', type: 'LOGIC', severity: 'CRITICAL' },
            { regex: /exec\s*\(/, msg: 'Use of exec() is dangerous — allows arbitrary code execution', type: 'LOGIC', severity: 'CRITICAL' },
            { regex: /(password|secret|api_key|apikey|api_secret|auth_token|jwt_secret)\s*=\s*['"][^'"]+['"]/i, msg: 'Hardcoded secret/credential detected', type: 'LOGIC', severity: 'CRITICAL' },
            { regex: /\.innerHTML\s*=/, msg: 'innerHTML assignment — XSS vulnerability', type: 'LOGIC', severity: 'CRITICAL' },
            { regex: /\.outerHTML\s*=/, msg: 'outerHTML assignment — XSS vulnerability', type: 'LOGIC', severity: 'CRITICAL' },
            { regex: /document\.write\s*\(/, msg: 'document.write() — XSS vulnerability', type: 'LOGIC', severity: 'CRITICAL' },
            { regex: /new\s+Function\s*\(/, msg: 'new Function() constructor — code injection risk', type: 'LOGIC', severity: 'CRITICAL' },
            { regex: /createHash\s*\(\s*['"]md5['"]/, msg: 'Weak crypto: MD5 hash is insecure', type: 'LOGIC', severity: 'CRITICAL' },
            { regex: /createHash\s*\(\s*['"]sha1['"]/, msg: 'Weak crypto: SHA-1 hash is insecure', type: 'LOGIC', severity: 'WARNING' },
            { regex: /hashlib\.md5\s*\(/, msg: 'Weak crypto: MD5 hash is insecure', type: 'LOGIC', severity: 'CRITICAL' },
            { regex: /hashlib\.sha1\s*\(/, msg: 'Weak crypto: SHA-1 hash is insecure', type: 'LOGIC', severity: 'WARNING' },
            { regex: /Math\.random\s*\(/, msg: 'Math.random() is not cryptographically secure', type: 'LOGIC', severity: 'WARNING' },
            { regex: /rejectUnauthorized\s*:\s*false/, msg: 'SSL/TLS verification disabled', type: 'LOGIC', severity: 'CRITICAL' },
            { regex: /verify\s*=\s*False/, msg: 'SSL verification disabled (verify=False)', type: 'LOGIC', severity: 'CRITICAL' },
            { regex: /os\.system\s*\(/, msg: 'os.system() — command injection risk', type: 'LOGIC', severity: 'CRITICAL' },
            { regex: /subprocess.*shell\s*=\s*True/, msg: 'subprocess with shell=True — command injection risk', type: 'LOGIC', severity: 'CRITICAL' },
            { regex: /pickle\.(load|loads)\s*\(/, msg: 'pickle deserialization — arbitrary code execution risk', type: 'LOGIC', severity: 'CRITICAL' },
            { regex: /yaml\.load\s*\(/, msg: 'yaml.load() without SafeLoader — code execution risk', type: 'LOGIC', severity: 'CRITICAL' },
            { regex: /setTimeout\s*\(\s*['"]/, msg: 'setTimeout with string argument — eval equivalent', type: 'LOGIC', severity: 'CRITICAL' },
            { regex: /setInterval\s*\(\s*['"]/, msg: 'setInterval with string argument — eval equivalent', type: 'LOGIC', severity: 'CRITICAL' },
            { regex: /origin\s*:\s*['"]?\*['"]?/, msg: 'CORS wildcard origin — allows any domain', type: 'LOGIC', severity: 'WARNING' },
            { regex: /__proto__/, msg: '__proto__ access — prototype pollution risk', type: 'LOGIC', severity: 'CRITICAL' },
            // Style / Linting
            { regex: /console\.(log|debug|info)\s*\(/, msg: 'Console statement left in code', type: 'LINTING', severity: 'INFO' },
            { regex: /\bprint\s*\(/, msg: 'Print statement left in code', type: 'LINTING', severity: 'INFO' },
            { regex: /\bdebugger\b/, msg: 'Debugger statement left in code', type: 'LINTING', severity: 'WARNING' },
            { regex: /\balert\s*\(/, msg: 'alert() usage — remove before production', type: 'LINTING', severity: 'WARNING' },
            { regex: /\bvar\s+\w/, msg: 'Use let/const instead of var', type: 'LINTING', severity: 'INFO' },
            { regex: /TODO|FIXME|HACK|XXX/, msg: 'TODO/FIXME comment found', type: 'LINTING', severity: 'INFO' },
            // Best practice
            { regex: /catch\s*\([^)]*\)\s*\{\s*\}/, msg: 'Empty catch block — errors silently swallowed', type: 'LOGIC', severity: 'WARNING' },
            { regex: /catch\s*:\s*$/, msg: 'Bare except/catch — catches all errors', type: 'LOGIC', severity: 'WARNING' },
            { regex: /except\s*:/, msg: 'Bare except clause — catches all exceptions', type: 'LOGIC', severity: 'WARNING' },
            { regex: /throw\s+['"]/, msg: 'Throw string literal — use Error object', type: 'LOGIC', severity: 'WARNING' },
            { regex: /==\s*null|!=\s*null/, msg: 'Use strict equality (===) for null checks', type: 'LOGIC', severity: 'INFO' },
            { regex: /import\s+\*\s+from/, msg: 'Wildcard import detected', type: 'IMPORT', severity: 'WARNING' },
            { regex: /from\s+\S+\s+import\s+\*/, msg: 'Wildcard import (from x import *)', type: 'IMPORT', severity: 'WARNING' },
            { regex: /\bwith\s*\(/, msg: 'with statement — makes code unpredictable', type: 'LOGIC', severity: 'WARNING' },
            { regex: /readFileSync|writeFileSync|existsSync/, msg: 'Synchronous file operation — blocks event loop', type: 'LOGIC', severity: 'WARNING' },
            { regex: /def\s+\w+\s*\(.*=\s*\[\s*\]/, msg: 'Mutable default argument (list) — shared across calls', type: 'LOGIC', severity: 'WARNING' },
            { regex: /def\s+\w+\s*\(.*=\s*\{\s*\}/, msg: 'Mutable default argument (dict) — shared across calls', type: 'LOGIC', severity: 'WARNING' },
            { regex: /\bglobal\s+\w/, msg: 'Global statement — avoid mutable global state', type: 'LOGIC', severity: 'WARNING' },
            { regex: /\bassert\s+/, msg: 'Assert statement — disabled with -O flag in production', type: 'LOGIC', severity: 'INFO' },
        ];

        for (let i = 0; i < lines.length; i++) {
            for (const { regex, msg, type, severity } of patterns) {
                if (regex.test(lines[i])) {
                    violations.push({
                        line: i + 1,
                        message: msg,
                        category: type,
                        severity: severity || 'WARNING',
                        snippet: lines[i].trim(),
                    });
                }
            }
        }

        return violations;
    }

    /**
     * Check for syntax errors by attempting to parse the file
     * JS/TS: uses Node's vm.compileFunction()
     * Python: uses python -c "import ast; ast.parse(...)"
     */
    _checkSyntax(content, language, filePath) {
        const errors = [];

        if (language === 'javascript' || language === 'typescript') {
            // TypeScript and JSX files cannot be parsed by Node vm.Script
            if (filePath.endsWith('.ts') || filePath.endsWith('.tsx') || filePath.endsWith('.jsx')) {
                return errors;
            }

            // ES modules (import/export) cannot be parsed by CommonJS vm.Script
            const isESM = /^\s*(import|export)\b/m.test(content) || content.includes('import ') || content.includes('export ');
            if (isESM) {
                return errors;
            }

            try {
                // Strip hashbang if present
                const code = content.replace(/^#!.*\n/, '\n');
                new vm.Script(code, { filename: filePath });
            } catch (err) {
                if (err instanceof SyntaxError) {
                    const msg = err.message || '';
                    // Exclude false positives from ESM syntax in vm.Script
                    if (
                        msg.includes('Cannot use import statement') ||
                        msg.includes("Unexpected token 'export'") ||
                        msg.includes('Unexpected token export') ||
                        msg.includes('Unexpected token <')
                    ) {
                        return errors;
                    }
                    const lineMatch = err.stack?.match(/:([0-9]+)/);
                    const line = lineMatch ? parseInt(lineMatch[1], 10) : 0;
                    errors.push({
                        file: filePath,
                        line,
                        source: 'syntax-check',
                        bug_type: 'SYNTAX',
                        description: `SyntaxError: ${err.message}`,
                        code_snippet: this._extractSnippet(content, line),
                        severity: 'CRITICAL',
                        rule: 'syntax-check',
                    });
                }
            }
        }

        if (language === 'python') {
            try {
                execSync('python -c "import sys, ast; ast.parse(sys.stdin.read())"', {
                    input: content,
                    timeout: 5000,
                    encoding: 'utf-8',
                    stdio: ['pipe', 'pipe', 'pipe'],
                });
            } catch (err) {
                const output = (err.stderr || err.stdout || err.message || '').toString();
                if (output.includes('SyntaxError')) {
                    const lineMatch = output.match(/line\s+(\d+)/i);
                    const line = lineMatch ? parseInt(lineMatch[1], 10) : 0;
                    const msgMatch = output.match(/SyntaxError:\s*(.+)/i);
                    const msg = msgMatch ? msgMatch[1].trim() : 'Invalid syntax';
                    errors.push({
                        file: filePath,
                        line,
                        bug_type: 'SYNTAX',
                        description: `SyntaxError: ${msg}`,
                        code_snippet: this._extractSnippet(content, line),
                        severity: 'CRITICAL',
                        rule: 'syntax-check',
                    });
                }
            }
        }

        return errors;
    }
}
