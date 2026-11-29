import { describe, expect, it } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@gemini-proxy/database';
import { loadUserCatalogIds, visibleCatalogModelIds } from './load-user-catalog-ids';

describe('visibleCatalogModelIds', () => {
    it('keeps unrelated custom ids and drops retired Gemini ids from every source', () => {
        const actual = visibleCatalogModelIds([
            { model_id: 'gemini-2.0-flash', source: 'google_live' },
            { model_id: 'gemini-3.8-flash', source: 'google_live' },
            { model_id: 'gemini-2.0-flash', source: 'custom' },
            { model_id: 'my-alias', source: 'custom' },
        ]);
        expect(actual).toEqual(['my-alias']);
    });
});

describe('loadUserCatalogIds', () => {
    it('asks for source and returns only rows that should appear on a models list', async () => {
        const selected: string[] = [];
        const supabase = {
            from(table: string) {
                expect(table).toBe('user_model_catalog');
                return {
                    select(columns: string) {
                        selected.push(columns);
                        return {
                            eq: async () => ({
                                data: [
                                    { model_id: 'gemini-2.0-flash', source: 'google_live' },
                                    { model_id: 'gemini-3.8-flash', source: 'google_live' },
                                    { model_id: 'gemini-2.0-flash', source: 'custom' },
                                    { model_id: 'my-alias', source: 'custom' },
                                ],
                                error: null,
                            }),
                        };
                    },
                };
            },
        } as unknown as SupabaseClient<Database>;
        const actual = await loadUserCatalogIds(supabase, 'user-1');
        expect(selected).toEqual(['model_id, source']);
        expect(actual).toEqual(['my-alias']);
    });
});
