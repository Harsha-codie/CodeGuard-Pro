/**
 * FixAgent — AI-powered code fix generator
 * 
 * Receives ONE issue at a time with minimal code context.
 * Generates a corrected code block using the Gemini API.
 * Never sends the entire repository to the LLM.
 */

import { generateGeminiText } from '../../gemini-client.js';

export class FixAgent {
    constructor() {
        this.apiKey = process.env.GEMINI_API_KEY?.trim();
        this.diagnostics = {
            provider: this.apiKey ? 'gemini' : 'rule-based',
            aiConfigured: Boolean(this.apiKey),
            geminiAttempts: 0,
            fallbackAttempts: 0,
            generatedFixes: 0,
            unfixableFixes: 0,
            errors: [],
        };
    }

    getDiagnostics() {
        return {
            ...this.diagnostics,
            errors: [...this.diagnostics.errors],
        };
    }

    /**
     * Generate a fix for a single issue
     * 
     * @param {Object} issue - { file, line, bug_type, description, code_snippet }
     * @param {string} fullFileContent - The full content of the affected file
     * @returns {Object} - { success, fixedCode, commitMessage, explanation }
     */
    async generateFix(issue, fullFileContent, { timeoutMs = 8000 } = {}) {
        console.log(`[FixAgent] Generating fix for ${issue.file}:${issue.line} (${issue.bug_type})`);

        // Extract relevant context (not the whole file — just around the issue)
        const contextSnippet = this._extractContext(fullFileContent, issue.line, 15);

        const prompt = this._buildPrompt(issue, contextSnippet, fullFileContent);

        try {
            if (!this.apiKey) {
                // No AI key — use rule-based fixes
                this.diagnostics.fallbackAttempts += 1;
                return {
                    ...this._ruleBasedFix(issue, fullFileContent),
                    provider: 'rule-based',
                    providerCode: 'MISSING_API_KEY',
                };
            }

            let generated;
            try {
                this.diagnostics.geminiAttempts += 1;
                generated = await generateGeminiText({
                    apiKey: this.apiKey,
                    prompt,
                    generationConfig: {
                        temperature: 0.1,
                        maxOutputTokens: 4096,
                    },
                    timeoutMs,
                });
            } catch (error) {
                console.warn(`[FixAgent] Gemini generation failed: ${error.message}`);
                this._recordError(error);
                this.diagnostics.fallbackAttempts += 1;
                return {
                    ...this._ruleBasedFix(issue, fullFileContent),
                    provider: 'rule-based',
                    providerCode: error.code || 'GEMINI_ERROR',
                    providerMessage: 'Gemini was unavailable; deterministic fallback was attempted.',
                };
            }

            const parsed = this._parseAIResponse(generated.text, issue, fullFileContent);
            if (parsed.provider === 'rule-based') {
                this.diagnostics.fallbackAttempts += 1;
            } else if (parsed.success) {
                this.diagnostics.generatedFixes += 1;
            }
            return { ...parsed, provider: parsed.provider || 'gemini', model: generated.model };

        } catch (error) {
            console.error(`[FixAgent] Error: ${error.message}`);
            this._recordError(error);
            this.diagnostics.fallbackAttempts += 1;
            return {
                ...this._ruleBasedFix(issue, fullFileContent),
                provider: 'rule-based',
                providerCode: error.code || 'FIX_AGENT_ERROR',
                providerMessage: 'Fix generation failed; deterministic fallback was attempted.',
            };
        }
    }

    _recordError(error) {
        const code = error?.code || 'UNKNOWN';
        const message = String(error?.message || 'Unknown fix-generation error').replace(/\s+/g, ' ').trim().slice(0, 240);
        if (!this.diagnostics.errors.some((entry) => entry.code === code && entry.message === message)) {
            this.diagnostics.errors.push({ code, message });
        }
    }

    /**
     * Build the prompt for the AI
     */
    _buildPrompt(issue, contextSnippet, fullContent) {
        return `You are a code fix agent. Fix ONLY the specific issue described below.
Do NOT change any other code. Preserve all existing logic, comments, and formatting.

FILE: ${issue.file}
LINE: ${issue.line}
BUG TYPE: ${issue.bug_type}
DESCRIPTION: ${issue.description}

CODE CONTEXT (around line ${issue.line}):
\`\`\`
${contextSnippet}
\`\`\`

FULL FILE:
\`\`\`
${fullContent}
\`\`\`

INSTRUCTIONS:
1. Return the COMPLETE fixed file content
2. Fix ONLY the described issue
3. Do NOT add new features or refactor
4. Preserve all comments, imports, and structure
5. If you cannot fix it safely, return the original code unchanged

RESPONSE FORMAT:
===FIXED_CODE_START===
(complete fixed file content here)
===FIXED_CODE_END===
===COMMIT_MESSAGE===
[AI-AGENT] (your commit message here)
===EXPLANATION===
(brief explanation of what was fixed)`;
    }

    /**
     * Parse AI response into structured fix
     */
    _parseAIResponse(text, issue, originalContent) {
        try {
            // Extract fixed code
            const codeMatch = text.match(/===FIXED_CODE_START===\s*\n?([\s\S]*?)===FIXED_CODE_END===/);
            const commitMatch = text.match(/===COMMIT_MESSAGE===\s*\n?(.*?)(?:\n|===)/);
            const explainMatch = text.match(/===EXPLANATION===\s*\n?([\s\S]*?)$/);

            if (!codeMatch) {
                // Try extracting from code block
                const blockMatch = text.match(/```[\w]*\n([\s\S]*?)```/);
                if (blockMatch) {
                    return {
                        success: true,
                        fixedCode: blockMatch[1].trim(),
                        commitMessage: `[AI-AGENT] Fix ${issue.bug_type.toLowerCase()} in ${issue.file}`,
                        explanation: `Fixed ${issue.bug_type} issue at line ${issue.line}`,
                        provider: 'gemini',
                    };
                }
                return {
                    ...this._ruleBasedFix(issue, originalContent),
                    provider: 'rule-based',
                    providerCode: 'INVALID_AI_RESPONSE',
                };
            }

            const fixedCode = codeMatch[1].trim();
            const commitMessage = commitMatch?.[1]?.trim() || `[AI-AGENT] Fix ${issue.bug_type.toLowerCase()} in ${issue.file}`;
            const explanation = explainMatch?.[1]?.trim() || `Fixed ${issue.bug_type} issue`;

            // Validate: fixed code should be similar length (not empty or doubled)
            if (fixedCode.length < originalContent.length * 0.3 || fixedCode.length > originalContent.length * 3) {
                console.warn('[FixAgent] AI output suspicious length, using rule-based fix');
                return this._ruleBasedFix(issue, originalContent);
            }

            return {
                success: true,
                fixedCode,
                commitMessage: commitMessage.startsWith('[AI-AGENT]') ? commitMessage : `[AI-AGENT] ${commitMessage}`,
                explanation,
                provider: 'gemini',
            };

        } catch (error) {
            console.error('[FixAgent] Failed to parse AI response:', error.message);
            return {
                ...this._ruleBasedFix(issue, originalContent),
                provider: 'rule-based',
                providerCode: 'INVALID_AI_RESPONSE',
            };
        }
    }

    /**
     * Rule-based fix fallback (no AI key needed)
     */
    _ruleBasedFix(issue, originalContent) {
        const lines = originalContent.split('\n');
        const lineIdx = issue.line - 1;
        let fixed = false;
        let description = '';

        if (lineIdx < 0 || lineIdx >= lines.length) {
            return { success: false, fixedCode: originalContent, commitMessage: '', explanation: 'Line out of range' };
        }

        const line = lines[lineIdx];

        switch (issue.bug_type) {
            case 'SYNTAX': {
                // Fix common syntax issues
                // Missing semicolons (JS/TS)
                if (issue.file.match(/\.(js|ts|jsx|tsx)$/) && !line.trim().endsWith(';') && !line.trim().endsWith('{') && !line.trim().endsWith('}') && !line.trim().endsWith(',') && !line.trim().startsWith('//') && !line.trim().startsWith('/*') && !line.trim().startsWith('*') && line.trim().length > 0) {
                    lines[lineIdx] = line.replace(/\s*$/, ';');
                    fixed = true;
                    description = 'Added missing semicolon';
                }
                break;
            }

            case 'LINTING': {
                // Remove console.log statements
                if (line.match(/console\.(log|debug|info)\s*\(/)) {
                    lines[lineIdx] = `// ${line.trim()} // Removed by AI-AGENT`;
                    fixed = true;
                    description = 'Commented out console statement';
                }
                // Fix naming conventions
                break;
            }

            case 'LOGIC': {
                // eval replacement is context-dependent; never replace it
                // with Function(), which would preserve the code-execution risk.
                if (line.match(/\beval\s*\(/)) {
                    description = 'Manual review required: eval() needs a context-specific safe replacement';
                }
                // Fix == to ===
                if (line.match(/[^=!]==[^=]/)) {
                    lines[lineIdx] = line.replace(/([^=!])==([^=])/g, '$1===$2');
                    fixed = true;
                    description = 'Fixed loose equality to strict equality';
                }
                // Fix hardcoded secrets in assignments and object properties.
                const secretPattern = /((?:password|passwd|pwd|secret|api[_-]?key|apikey|token|auth|credential)\s*[:=]\s*)(['"])[^'"]*\2/i;
                if (line.match(secretPattern)) {
                    lines[lineIdx] = line.replace(secretPattern, '$1process.env.SECRET_VALUE');
                    fixed = true;
                    description = 'Replaced hardcoded secret with environment variable';
                }
                break;
            }

            case 'TYPE_ERROR': {
                // Add null checks
                if (line.match(/\.\w+/) && !line.match(/\?\./)) {
                    // Add optional chaining
                    lines[lineIdx] = line.replace(/(\w+)\.(\w+)/g, '$1?.$2');
                    fixed = true;
                    description = 'Added optional chaining for null safety';
                }
                break;
            }

            case 'IMPORT': {
                // Commenting out an import can break the whole module. Leave
                // context-specific import repairs to Gemini/manual review.
                description = 'Manual review required: import repair depends on the missing module and intended API';
                break;
            }

            case 'INDENTATION': {
                // Fix indentation (replace tabs with spaces)
                if (line.match(/\t/)) {
                    lines[lineIdx] = line.replace(/\t/g, '    ');
                    fixed = true;
                    description = 'Fixed indentation (tabs to spaces)';
                }
                break;
            }
        }

        return {
            success: fixed,
            fixedCode: lines.join('\n'),
            commitMessage: fixed ? `[AI-AGENT] Fix ${issue.bug_type.toLowerCase()} in ${issue.file}` : '',
            explanation: fixed ? description : 'Could not auto-fix this issue',
        };
    }

    /**
     * Extract context around a line number
     */
    _extractContext(content, line, contextLines = 10) {
        const lines = content.split('\n');
        const start = Math.max(0, line - contextLines - 1);
        const end = Math.min(lines.length, line + contextLines);
        return lines
            .slice(start, end)
            .map((l, i) => `${start + i + 1}: ${l}`)
            .join('\n');
    }
}
