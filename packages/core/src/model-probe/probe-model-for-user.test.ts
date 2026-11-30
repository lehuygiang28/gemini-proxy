import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@gemini-proxy/database';
import { probeModelForUser } from './probe-model-for-user';

type KeyRow = {
    id: string;
    name: string;
    api_key_value: string;
    is_active: boolean;
    cooldown_until: string | null;
};

function createSupabase(rows: KeyRow[]): SupabaseClient<Database> {
    return {
        from(table: string) {
            if (table !== 'api_keys') {
                throw new Error(`unexpected table ${table}`);
            }
            const filters = new Map<string, unknown>();
            let skipCooled = false;
            const chain = {
                select: () => chain,
                eq: (field: string, value: unknown) => {
                    filters.set(field, value);
                    return chain;
                },
                is: (field: string, value: unknown) => {
                    filters.set(field, value);
                    return chain;
                },
                or: (expression: string) => {
                    if (expression.includes('cooldown_until')) {
                        skipCooled = true;
                    }
                    return chain;
                },
                order: () => chain,
                limit: () => chain,
                maybeSingle: async () => {
                    const matched = matchRows(rows, filters, skipCooled);
                    return { data: matched[0] ?? null, error: null };
                },
                then: (
                    resolve: (value: { data: KeyRow[]; error: null }) => unknown,
                    reject?: (reason: unknown) => unknown,
                ) =>
                    Promise.resolve({
                        data: matchRows(rows, filters, skipCooled),
                        error: null,
                    }).then(resolve, reject),
            };
            return chain;
        },
    } as unknown as SupabaseClient<Database>;
}

function matchRows(rows: KeyRow[], filters: Map<string, unknown>, skipCooled: boolean): KeyRow[] {
    const now = Date.now();
    return rows.filter((row) => {
        if (filters.get('id') !== undefined && row.id !== filters.get('id')) {
            return false;
        }
        if (filters.get('is_active') === true && !row.is_active) {
            return false;
        }
        if (filters.get('deleted_at') === null) {
            // rows in this fixture are not deleted
        }
        if (skipCooled && row.cooldown_until && new Date(row.cooldown_until).getTime() > now) {
            return false;
        }
        return true;
    });
}

const deadKey: KeyRow = {
    id: 'key-dead',
    name: 'dead-key',
    api_key_value: 'AIzaSyDEAD',
    is_active: true,
    cooldown_until: null,
};
const liveKey: KeyRow = {
    id: 'key-live',
    name: 'live-key',
    api_key_value: 'AIzaSyLIVE',
    is_active: true,
    cooldown_until: null,
};

describe('probeModelForUser', () => {
    it('returns no_api_key when the user has no active keys', async () => {
        const actual = await probeModelForUser({
            supabase: createSupabase([]),
            userId: 'user-1',
            modelId: 'gemini-2.0-flash',
        });
        expect(actual).toEqual({ ok: false, message: 'no_api_key', tried: 0 });
    });

    it('probes an inactive key when its id is explicit', async () => {
        const fetchImpl = vi.fn(
            async () => new Response(JSON.stringify({ candidates: [] }), { status: 200 }),
        );
        const actual = await probeModelForUser({
            supabase: createSupabase([
                {
                    id: 'key-off',
                    name: 'paused',
                    api_key_value: 'AIzaSyOFF',
                    is_active: false,
                    cooldown_until: null,
                },
            ]),
            userId: 'user-1',
            modelId: 'gemini-2.0-flash',
            apiKeyId: 'key-off',
            fetchImpl,
        });
        expect(actual).toEqual({ ok: true, keyName: 'paused' });
        expect(fetchImpl).toHaveBeenCalledOnce();
    });

    it('skips a cooled key and a rejected credential, then reports the working key', async () => {
        const fetchImpl = vi.fn(async (request: Request) => {
            const apiKey = request.headers.get('x-goog-api-key');
            if (apiKey === 'AIzaSyDEAD') {
                return new Response(JSON.stringify({ error: { message: 'API key not valid' } }), {
                    status: 400,
                });
            }
            return new Response(JSON.stringify({ candidates: [{ content: {} }] }), {
                status: 200,
            });
        });
        const actual = await probeModelForUser({
            supabase: createSupabase([
                {
                    ...deadKey,
                    id: 'key-cooled',
                    name: 'cooled',
                    api_key_value: 'AIzaSyCOOL',
                    cooldown_until: '2999-01-01T00:00:00.000Z',
                },
                deadKey,
                liveKey,
            ]),
            userId: 'user-1',
            modelId: 'gemini-2.0-flash',
            fetchImpl,
        });
        expect(actual).toEqual({ ok: true, keyName: 'live-key' });
        expect(fetchImpl).toHaveBeenCalledTimes(2);
    });

    it('stops on a model error instead of spending the next key', async () => {
        const fetchImpl = vi.fn(
            async () =>
                new Response(JSON.stringify({ error: { message: 'Model not found' } }), {
                    status: 404,
                }),
        );
        const actual = await probeModelForUser({
            supabase: createSupabase([deadKey, liveKey]),
            userId: 'user-1',
            modelId: 'missing-model',
            fetchImpl,
        });
        expect(actual).toEqual({
            ok: false,
            message: 'Model not found',
            status: 404,
            keyName: 'dead-key',
            tried: 1,
        });
        expect(fetchImpl).toHaveBeenCalledOnce();
    });
});
