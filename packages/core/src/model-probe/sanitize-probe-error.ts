const REDACTED = '[redacted]';

export function sanitizeProbeErrorMessage(
    message: string,
    secrets: readonly string[],
    maxLength = 280,
): string {
    let sanitized = message.trim();
    for (const secret of secrets) {
        if (secret.length < 8) {
            continue;
        }
        sanitized = sanitized.split(secret).join(REDACTED);
    }
    if (sanitized.length <= maxLength) {
        return sanitized;
    }
    return `${sanitized.slice(0, maxLength - 1)}…`;
}
