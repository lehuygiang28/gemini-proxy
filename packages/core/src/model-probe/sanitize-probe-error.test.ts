import { describe, expect, it } from 'vitest';
import { sanitizeProbeErrorMessage } from './sanitize-probe-error';

describe('sanitizeProbeErrorMessage', () => {
    it('removes the api key and caps the length', () => {
        const secret = 'AIzaSySECRETVALUE0001';
        const actual = sanitizeProbeErrorMessage(
            `bad key ${secret} ${'x'.repeat(400)}`,
            [secret],
            40,
        );
        expect(actual.includes(secret)).toBe(false);
        expect(actual.startsWith('bad key [redacted]')).toBe(true);
        expect(actual.length).toBeLessThanOrEqual(40);
    });
});
