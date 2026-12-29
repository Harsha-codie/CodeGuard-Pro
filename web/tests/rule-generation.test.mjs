import test from 'node:test';
import assert from 'node:assert/strict';
import { generateGeminiText } from '../lib/gemini-client.js';
import { cleanTreeSitterQuery, isValidTreeSitterQuery } from '../lib/tree-sitter-query.js';

test('query cleanup preserves captures, predicates, alternatives and multiple patterns', () => {
    for (const query of [
        '(call_expression) @target',
        '(identifier) @target\n(#match? @target "[a-z()]+")',
        '[ (call_expression) (new_expression) ] @target',
        '(function_declaration\n name: (identifier) @target\n)\n(class_declaration) @target',
    ]) {
        assert.equal(cleanTreeSitterQuery(`\`\`\`scheme\n${query}\n\`\`\``), query);
        assert.equal(isValidTreeSitterQuery(query), true);
    }
    assert.equal(isValidTreeSitterQuery('(identifier'), false);
    assert.equal(isValidTreeSitterQuery('(identifier)]'), false);
});

test('Gemini returns visible text only and keeps credentials out of the URL', async (t) => {
    t.mock.method(globalThis, 'fetch', async (url, options) => {
        assert.ok(!url.includes('test-key'));
        assert.equal(options.headers['x-goog-api-key'], 'test-key');
        return Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [
            { text: 'private thought', thought: true }, { text: '(identifier) @target' },
        ] } }] });
    });
    const result = await generateGeminiText({ apiKey: 'test-key', prompt: 'test', timeoutMs: 1000 });
    assert.equal(result.text, '(identifier) @target');
    assert.equal(result.attempts, 1);
});

test('Gemini deadline includes response body reads', async (t) => {
    t.mock.method(globalThis, 'fetch', async (_url, { signal }) => ({
        ok: true,
        text: () => new Promise((_, reject) => signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })), { once: true })),
    }));
    await assert.rejects(generateGeminiText({ apiKey: 'test', prompt: 'test', timeoutMs: 30 }), { code: 'TIMEOUT' });
});

test('Gemini reports quota/configuration and truncated output without pointless retries', async (t) => {
    let calls = 0;
    t.mock.method(globalThis, 'fetch', async () => { calls++; return new Response('{}', { status: 429 }); });
    await assert.rejects(generateGeminiText({ apiKey: 'test', prompt: 'test' }), { code: 'RATE_LIMIT' });
    assert.equal(calls, 1);
    globalThis.fetch = async () => Response.json({ candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [{ text: '(identifier' }] } }] });
    await assert.rejects(generateGeminiText({ apiKey: 'test', prompt: 'test' }), { code: 'TRUNCATED_RESPONSE' });
});

test('Gemini falls back when a configured model is no longer available', async (t) => {
    let calls = 0;
    t.mock.method(globalThis, 'fetch', async (url) => {
        calls += 1;
        if (url.includes('old-model')) return new Response('{}', { status: 404 });
        return Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: 'OK' }] } }] });
    });

    const result = await generateGeminiText({
        apiKey: 'test',
        prompt: 'test',
        models: ['old-model', 'new-model'],
        timeoutMs: 1000,
    });

    assert.equal(calls, 2);
    assert.equal(result.model, 'new-model');
    assert.equal(result.text, 'OK');
});
