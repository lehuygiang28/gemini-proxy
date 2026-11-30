import { describe, expect, it, vi } from 'vitest';
import {
    DEFAULT_GEMINI_PROBE_MODEL,
    GEMINI_MODEL_PROBE_MESSAGE,
    probeGeminiModel,
} from './probe-gemini-model';

describe('probeGeminiModel', () => {
    it('defaults the API key probe to a model Google still serves', () => {
        expect(DEFAULT_GEMINI_PROBE_MODEL).toBe('gemini-3.8-flash');
    });

    it('posts a minimal generateContent request with "hi"', async () => {
        const fetchImpl = vi.fn(async (request: Request) => {
            expect(request.method).toBe('POST');
            expect(request.url).toBe(
                'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent',
            );
            const body = JSON.parse(await request.text()) as {
                contents: Array<{ parts: Array<{ text: string }> }>;
            };
            expect(body.contents[0]?.parts[0]?.text).toBe(GEMINI_MODEL_PROBE_MESSAGE);
            expect(request.headers.get('x-goog-api-key')).toBe('AIzaSyTEST');
            return new Response(JSON.stringify({ candidates: [] }), { status: 200 });
        });
        const actual = await probeGeminiModel({
            apiKeyValue: 'AIzaSyTEST',
            modelId: 'models/gemini-2.0-flash',
            fetchImpl,
        });
        expect(actual).toEqual({ ok: true });
        expect(fetchImpl).toHaveBeenCalledOnce();
    });

    it('returns upstream error details when generateContent fails', async () => {
        const fetchImpl = vi.fn(
            async () =>
                new Response(
                    JSON.stringify({
                        error: { message: 'Model not found' },
                    }),
                    { status: 404 },
                ),
        );
        const actual = await probeGeminiModel({
            apiKeyValue: 'AIzaSyTEST',
            modelId: 'gemini-missing',
            fetchImpl,
        });
        expect(actual).toEqual({
            ok: false,
            status: 404,
            message: 'Model not found',
        });
    });

    it('redacts the api key from an upstream message', async () => {
        const fetchImpl = vi.fn(
            async () =>
                new Response(
                    JSON.stringify({
                        error: { message: 'rejected AIzaSyTEST in request' },
                    }),
                    { status: 400 },
                ),
        );
        const actual = await probeGeminiModel({
            apiKeyValue: 'AIzaSyTEST',
            modelId: 'gemini-2.0-flash',
            fetchImpl,
        });
        expect(actual).toEqual({
            ok: false,
            status: 400,
            message: 'rejected [redacted] in request',
        });
    });

    it('reports a timeout when the request is aborted', async () => {
        const fetchImpl = vi.fn(async () => {
            const error = new Error('aborted');
            error.name = 'AbortError';
            throw error;
        });
        const actual = await probeGeminiModel({
            apiKeyValue: 'AIzaSyTEST',
            modelId: 'gemini-2.0-flash',
            fetchImpl,
        });
        expect(actual).toEqual({ ok: false, message: 'upstream_timeout' });
    });

    it('rejects non-https gemini base urls', async () => {
        const actual = await probeGeminiModel({
            apiKeyValue: 'AIzaSyTEST',
            modelId: 'gemini-2.0-flash',
            geminiBaseUrl: 'http://evil.test/',
        });
        expect(actual).toEqual({ ok: false, message: 'invalid_gemini_base_url' });
    });
});
