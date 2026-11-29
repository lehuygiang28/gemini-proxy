import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@gemini-proxy/database';
import { isUnlistedGeminiModel } from '../constants/gemini-pricing';

type CatalogModelRow = {
    readonly model_id: string;
    readonly source: string;
};

/** Custom rows that are not a retired Gemini id. Live copies come from the upstream list. */
export function visibleCatalogModelIds(rows: readonly CatalogModelRow[]): string[] {
    return rows
        .filter((row) => row.source === 'custom' && !isUnlistedGeminiModel(row.model_id))
        .map((row) => row.model_id);
}

export async function loadUserCatalogIds(
    supabase: SupabaseClient<Database>,
    userId: string,
): Promise<string[]> {
    const { data, error } = await supabase
        .from('user_model_catalog')
        .select('model_id, source')
        .eq('user_id', userId);
    if (error || !data) {
        return [];
    }
    return visibleCatalogModelIds(data);
}
