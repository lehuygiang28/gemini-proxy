import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@gemini-proxy/database';
import {
    GEMINI_MODEL_PROBE_KEY_LIMIT,
    probeGeminiModel,
    type ProbeGeminiModelResult,
} from './probe-gemini-model';
import { shouldTryNextProbeKey } from './should-try-next-probe-key';

type ProbeKeyRow = {
    id: string;
    name: string;
    api_key_value: string;
};

export type ProbeModelForUserResult =
    | { readonly ok: true; readonly keyName: string }
    | (ProbeGeminiModelResult & {
          readonly ok: false;
          readonly keyName?: string;
          readonly tried: number;
      })
    | {
          readonly ok: false;
          readonly message: 'no_api_key' | 'api_key_not_found';
          readonly tried: 0;
      };

export async function probeModelForUser(input: {
    readonly supabase: SupabaseClient<Database>;
    readonly userId: string;
    readonly modelId: string;
    readonly apiKeyId?: string;
    readonly geminiBaseUrl?: string;
    readonly fetchImpl?: typeof fetch;
}): Promise<ProbeModelForUserResult> {
    const keys = await loadProbeKeys(input);
    if (keys.ok === false) {
        return keys.result;
    }
    let tried = 0;
    let lastFailure: Extract<ProbeModelForUserResult, { ok: false }> | null = null;
    for (const key of keys.rows) {
        tried += 1;
        const result = await probeGeminiModel({
            apiKeyValue: key.api_key_value,
            modelId: input.modelId,
            geminiBaseUrl: input.geminiBaseUrl,
            fetchImpl: input.fetchImpl,
        });
        if (result.ok === true) {
            return { ok: true, keyName: key.name };
        }
        const failure = {
            ok: false as const,
            message: result.message,
            status: result.status,
            keyName: key.name,
            tried,
        };
        lastFailure = failure;
        if (!shouldTryNextProbeKey(failure) || input.apiKeyId) {
            break;
        }
    }
    return (
        lastFailure ?? {
            ok: false,
            message: 'no_api_key',
            tried: 0,
        }
    );
}

async function loadProbeKeys(input: {
    readonly supabase: SupabaseClient<Database>;
    readonly userId: string;
    readonly apiKeyId?: string;
}): Promise<
    | { readonly ok: true; readonly rows: ProbeKeyRow[] }
    | {
          readonly ok: false;
          readonly result: {
              readonly ok: false;
              readonly message: 'no_api_key' | 'api_key_not_found';
              readonly tried: 0;
          };
      }
> {
    let query = input.supabase
        .from('api_keys')
        .select('id, name, api_key_value')
        .eq('user_id', input.userId)
        .is('deleted_at', null);
    if (input.apiKeyId) {
        const { data, error } = await query.eq('id', input.apiKeyId).maybeSingle();
        if (error || !data?.api_key_value) {
            return { ok: false, result: { ok: false, message: 'api_key_not_found', tried: 0 } };
        }
        return { ok: true, rows: [data] };
    }
    const nowIso = new Date().toISOString();
    const { data, error } = await query
        .eq('is_active', true)
        .or(`cooldown_until.is.null,cooldown_until.lte.${nowIso}`)
        .order('last_used_at', { ascending: true, nullsFirst: true })
        .order('last_error_at', { ascending: true, nullsFirst: true })
        .limit(GEMINI_MODEL_PROBE_KEY_LIMIT);
    if (error || !data || data.length === 0) {
        return { ok: false, result: { ok: false, message: 'no_api_key', tried: 0 } };
    }
    return {
        ok: true,
        rows: data.filter((row) => Boolean(row.api_key_value)),
    };
}
