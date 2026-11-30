'use client';

import React, { useState } from 'react';
import { Button, Tooltip, Typography } from 'antd';
import { CheckCircleOutlined, CloseCircleOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { useTranslation } from '@refinedev/core';
import { fetchModelProbe } from './fetch-model-probe';
import { formatProbeStatusLabel } from './format-probe-status-label';

type ProbeState = 'idle' | 'loading' | 'success' | 'error';

const ERROR_TEXT_MAX = 160;

export function ModelProbeButton(props: {
    readonly model: string;
    readonly apiKeyId?: string;
    readonly size?: 'small' | 'middle';
    readonly disabled?: boolean;
}) {
    const { translate } = useTranslation();
    const [state, setState] = useState<ProbeState>('idle');
    const [statusText, setStatusText] = useState<string | null>(null);

    const handleProbe = async () => {
        if (state === 'loading') {
            return;
        }
        setState('loading');
        setStatusText(null);
        try {
            const result = await fetchModelProbe({
                model: props.model,
                apiKeyId: props.apiKeyId,
            });
            const label = formatProbeStatusLabel({
                ok: result.ok === true,
                keyName: result.keyName,
                error: result.ok === true ? undefined : result.error,
                status: result.ok === true ? undefined : result.status,
                tried: result.ok === true ? undefined : result.tried,
                translate,
            });
            setStatusText(label);
            setState(result.ok === true ? 'success' : 'error');
        } catch (error) {
            setState('error');
            setStatusText(
                error instanceof Error ? error.message : translate('modelProbe.errors.probeFailed'),
            );
        }
    };

    const visibleText =
        statusText && statusText.length > ERROR_TEXT_MAX
            ? `${statusText.slice(0, ERROR_TEXT_MAX)}…`
            : statusText;

    const statusNode =
        state === 'success' && visibleText ? (
            <Typography.Text type="success">
                <CheckCircleOutlined /> {visibleText}
            </Typography.Text>
        ) : state === 'error' && visibleText ? (
            <Tooltip title={statusText !== visibleText ? statusText : undefined}>
                <Typography.Text type="danger" style={{ maxWidth: 420 }}>
                    <CloseCircleOutlined /> {visibleText}
                </Typography.Text>
            </Tooltip>
        ) : null;

    return (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Button
                size={props.size ?? 'small'}
                icon={<ThunderboltOutlined />}
                loading={state === 'loading'}
                disabled={props.disabled || state === 'loading'}
                onClick={() => void handleProbe()}
            >
                {translate('modelProbe.test')}
            </Button>
            {statusNode}
        </span>
    );
}
