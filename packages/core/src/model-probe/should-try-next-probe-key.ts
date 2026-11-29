export function shouldTryNextProbeKey(input: {
    readonly status?: number;
    readonly message: string;
}): boolean {
    if (
        input.message === 'network_error' ||
        input.message === 'upstream_timeout' ||
        input.message === 'invalid_gemini_base_url' ||
        input.message === 'model_required'
    ) {
        return false;
    }
    if (input.status === 401 || input.status === 403 || input.status === 429) {
        return true;
    }
    if (input.status === 500 || input.status === 503) {
        return true;
    }
    if (input.status === 400 && /api key/i.test(input.message)) {
        return true;
    }
    return false;
}
