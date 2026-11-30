import { formatModelProbeErrorMessage } from './format-model-probe-error';

type Translate = (key: string, vars?: Record<string, string | number>) => string;

export function formatProbeStatusLabel(input: {
    readonly ok: boolean;
    readonly keyName?: string;
    readonly error?: string;
    readonly status?: number;
    readonly tried?: number;
    readonly translate: Translate;
}): string {
    if (input.ok) {
        if (input.keyName) {
            return input.translate('modelProbe.successWithKey', { key: input.keyName });
        }
        return input.translate('modelProbe.success');
    }
    const detail = formatModelProbeErrorMessage(input.error ?? '', input.translate);
    const withStatus = input.status ? `${detail} (HTTP ${input.status})` : detail;
    const withKey = input.keyName ? `${input.keyName}: ${withStatus}` : withStatus;
    if (input.tried && input.tried > 1) {
        return `${withKey}. ${input.translate('modelProbe.triedKeys', { count: input.tried })}`;
    }
    return withKey;
}
