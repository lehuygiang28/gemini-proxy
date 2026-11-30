import { describe, expect, it } from 'vitest';
import { shouldTryNextProbeKey } from './should-try-next-probe-key';

describe('shouldTryNextProbeKey', () => {
    it('tries another key for credential and capacity failures', () => {
        expect(shouldTryNextProbeKey({ status: 401, message: 'unauthorized' })).toBe(true);
        expect(shouldTryNextProbeKey({ status: 403, message: 'forbidden' })).toBe(true);
        expect(
            shouldTryNextProbeKey({
                status: 400,
                message: 'API key not valid. Please pass a valid API key.',
            }),
        ).toBe(true);
        expect(shouldTryNextProbeKey({ status: 429, message: 'slow down' })).toBe(true);
    });

    it('stops when the model itself is rejected', () => {
        expect(shouldTryNextProbeKey({ status: 404, message: 'Model not found' })).toBe(false);
        expect(shouldTryNextProbeKey({ message: 'upstream_timeout' })).toBe(false);
        expect(shouldTryNextProbeKey({ message: 'network_error' })).toBe(false);
    });
});
