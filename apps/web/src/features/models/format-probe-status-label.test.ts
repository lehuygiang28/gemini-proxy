import { describe, expect, it } from 'vitest';
import { formatProbeStatusLabel } from './format-probe-status-label';

const translate = (key: string, vars?: Record<string, string | number>): string => {
    if (key === 'modelProbe.successWithKey') {
        return `OK · ${vars?.key}`;
    }
    if (key === 'modelProbe.triedKeys') {
        return `Tried ${vars?.count} keys`;
    }
    if (key === 'modelProbe.errors.upstreamTimeout') {
        return 'Timed out waiting for the model';
    }
    return key;
};

describe('formatProbeStatusLabel', () => {
    it('names the key that accepted the probe', () => {
        expect(
            formatProbeStatusLabel({
                ok: true,
                keyName: 'live-key',
                translate,
            }),
        ).toBe('OK · live-key');
    });

    it('shows the upstream sentence, status, and how many keys were tried', () => {
        expect(
            formatProbeStatusLabel({
                ok: false,
                keyName: 'dead-key',
                error: 'API key not valid. Please pass a valid API key.',
                status: 400,
                tried: 3,
                translate,
            }),
        ).toBe(
            'dead-key: API key not valid. Please pass a valid API key. (HTTP 400). Tried 3 keys',
        );
    });

    it('translates a timeout code', () => {
        expect(
            formatProbeStatusLabel({
                ok: false,
                error: 'upstream_timeout',
                translate,
            }),
        ).toBe('Timed out waiting for the model');
    });
});
