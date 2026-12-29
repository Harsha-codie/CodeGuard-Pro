/**
 * Utilities for handling Tree-sitter query text returned by an LLM.
 *
 * LLMs occasionally wrap a valid query in prose or Markdown. Extract only
 * the first balanced query expression and reject truncated responses before
 * they reach the rule editor/database.
 */

export function cleanTreeSitterQuery(value) {
    const text = String(value || '')
        .replace(/```[^\n]*\n?/g, '')
        .replace(/```/g, '')
        .trim();

    const start = text.search(/[([]/);
    if (start < 0) return '';

    const expression = extractQuery(text.slice(start));
    return expression || '';
}

export function isValidTreeSitterQuery(value) {
    const query = String(value || '').trim();
    if (!query || !/^[([]/.test(query)) return false;
    return Boolean(extractQuery(query) === query);
}

function extractQuery(text) {
    let cursor = 0;
    let end = 0;
    let found = false;

    while (cursor < text.length) {
        while (/\s/.test(text[cursor] || '')) cursor += 1;
        if (cursor >= text.length || !['(', '['].includes(text[cursor])) break;

        const expressionEnd = findExpressionEnd(text, cursor);
        if (expressionEnd < 0) return '';

        found = true;
        end = expressionEnd;
        cursor = expressionEnd;

        while (/\s/.test(text[cursor] || '')) cursor += 1;
        if (text[cursor] === '@') {
            const captureMatch = text.slice(cursor).match(/^@[A-Za-z0-9_.-]+/);
            if (!captureMatch) return '';
            cursor += captureMatch[0].length;
            end = cursor;
        }
    }

    return found ? text.slice(0, end).trim() : '';
}

function findExpressionEnd(text, start) {
    const stack = [];
    let quote = null;
    let escaped = false;

    for (let index = start; index < text.length; index += 1) {
        const char = text[index];

        if (quote) {
            if (escaped) {
                escaped = false;
            } else if (char === '\\') {
                escaped = true;
            } else if (char === quote) {
                quote = null;
            }
            continue;
        }

        if (char === '"' || char === "'") {
            quote = char;
            continue;
        }

        if (char === '(' || char === '[') {
            stack.push(char);
            continue;
        }

        if (char === ')' || char === ']') {
            const expected = char === ')' ? '(' : '[';
            if (stack.pop() !== expected) return -1;
            if (stack.length === 0) {
                return index + 1;
            }
        }
    }

    return -1;
}
