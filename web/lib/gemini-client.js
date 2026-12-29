/**
 * Small, bounded Gemini client shared by server-side AI flows.
 *
 * The caller gets one overall deadline instead of waiting through an
 * unbounded sequence of model retries. Secrets are never included in errors
 * returned to the caller.
 */

const DEFAULT_MODELS = [
    // Keep a currently available, low-latency model first.
    'gemini-3.1-flash-lite',
    'gemini-3.5-flash',
    'gemini-flash-latest',
    'gemini-3.8-flash',
];

const RETRYABLE_STATUS_CODES = new Set([404, 408, 500, 502, 503, 504]);

function createError(message, code, extra = {}) {
    const error = new Error(message);
    error.code = code;
    Object.assign(error, extra);
    return error;
}

async function fetchWithTimeout(url, options, timeoutMs) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
        const response = await fetch(url, { ...options, signal: controller.signal });
        const body = await response.text();
        return { response, body };
    } catch (error) {
        if (error?.name === 'AbortError') {
            throw createError(`Gemini request timed out after ${timeoutMs}ms`, 'TIMEOUT');
        }
        throw error;
    } finally {
        clearTimeout(timer);
    }
}

/**
 * Generate text with Gemini while respecting a single request deadline.
 *
 * @returns {Promise<{text: string, model: string, attempts: number, elapsedMs: number}>}
 */
export async function generateGeminiText({
    apiKey,
    prompt,
    generationConfig = {},
    models = DEFAULT_MODELS,
    timeoutMs = 15000,
}) {
    if (!apiKey) {
        throw createError('GEMINI_API_KEY is not configured in environment', 'MISSING_API_KEY');
    }

    const configuredModel = process.env.GEMINI_MODEL?.trim();
    const candidates = configuredModel
        ? [configuredModel, ...models.filter((model) => model !== configuredModel)]
        : models;
    const startedAt = Date.now();
    const deadline = startedAt + timeoutMs;
    let attempts = 0;
    let lastError = null;

    for (const model of candidates) {
        const remainingMs = deadline - Date.now();
        if (remainingMs <= 0) break;

        // Leave room for a bounded fallback attempt while keeping the total
        // request time predictable for the browser and the server route.
        const attemptTimeoutMs = Math.min(remainingMs, configuredModel ? remainingMs : 7000);

        attempts += 1;

        try {
            const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
            const { response, body } = await fetchWithTimeout(endpoint, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-goog-api-key': apiKey,
                },
                body: JSON.stringify({
                    contents: [{ parts: [{ text: prompt }] }],
                    generationConfig,
                }),
            }, attemptTimeoutMs);
            if (response.ok) {
                let data;
                try {
                    data = JSON.parse(body);
                } catch {
                    throw createError('Gemini returned an invalid JSON response', 'PROVIDER_ERROR');
                }

                const candidate = data.candidates?.[0];
                if (candidate?.finishReason === 'MAX_TOKENS') {
                    throw createError('Gemini response was truncated by the output limit', 'TRUNCATED_RESPONSE');
                }

                const text = data.candidates?.[0]?.content?.parts
                    ?.filter((part) => part.text && !part.thought)
                    ?.map((part) => part.text)
                    .join('')
                    .trim();

                if (!text) {
                    throw createError('Gemini returned an empty response', 'EMPTY_RESPONSE');
                }

                return {
                    text,
                    model,
                    attempts,
                    elapsedMs: Date.now() - startedAt,
                };
            }

            const providerMessage = body.replace(/\s+/g, ' ').slice(0, 240);
            const errorCode = response.status === 429
                ? 'RATE_LIMIT'
                : response.status === 401 || response.status === 403
                    ? 'AUTH_ERROR'
                    : 'PROVIDER_ERROR';
            lastError = createError(
                `Gemini request failed with HTTP ${response.status}`,
                errorCode,
                { status: response.status },
            );
            console.warn(`[Gemini] ${model} returned HTTP ${response.status}: ${providerMessage}`);

            if (!RETRYABLE_STATUS_CODES.has(response.status)) {
                break;
            }
        } catch (error) {
            lastError = error;
            console.warn(`[Gemini] ${model} request failed: ${error.message}`);

            // A non-retryable response or an empty provider response should be
            // reported immediately. Network/time-limit failures may try the
            // next candidate while the shared deadline still allows it.
            if (['EMPTY_RESPONSE', 'MISSING_API_KEY', 'TRUNCATED_RESPONSE', 'RATE_LIMIT', 'AUTH_ERROR'].includes(error.code)) {
                break;
            }
        }
    }

    if (Date.now() >= deadline || lastError?.code === 'TIMEOUT') {
        throw createError(`AI generation timed out after ${timeoutMs}ms`, 'TIMEOUT', { attempts });
    }

    if (['PROVIDER_ERROR', 'RATE_LIMIT', 'AUTH_ERROR', 'TRUNCATED_RESPONSE'].includes(lastError?.code)) {
        throw createError(
            lastError.message,
            lastError.code,
            { status: lastError.status, attempts },
        );
    }

    throw createError(
        lastError?.message || 'AI service is unavailable',
        lastError?.code || 'UNAVAILABLE',
        { attempts },
    );
}

export { DEFAULT_MODELS };
