import { Component, ErrorInfo, ReactNode } from 'react';

import { Logger } from '../utils/logger';
import { useT } from '../i18n';

export interface ErrorBoundaryFallbackArgs {
    error?: Error;
    componentName: string;
    reset: () => void;
}

interface Props {
    children: ReactNode;
    fallback?: ReactNode;
    fallbackRender?: (args: ErrorBoundaryFallbackArgs) => ReactNode;
    componentName?: string;
    reportToLogService?: boolean;
    resetKeys?: ReadonlyArray<unknown>;
    onReset?: () => void;
    /** Called once when the boundary catches. An overlay that should go away
     *  rather than show a fallback closes itself here (the Recap story). */
    onError?: () => void;
}

interface State {
    hasError: boolean;
    error?: Error;
}

/**
 * Fault-isolation boundary. Each independent feature region (Home, video, chat,
 * mod logs, sidebar) gets its own so a render fault in one degrades that one
 * panel instead of tearing down the whole tree. It resets on a `resetKeys`
 * change and exposes a manual `reset` to its fallback.
 */
class ErrorBoundary extends Component<Props, State> {
    constructor(props: Props) {
        super(props);
        this.state = { hasError: false };
    }

    static getDerivedStateFromError(error: Error): State {
        return { hasError: true, error };
    }

    componentDidCatch(error: Error, errorInfo: ErrorInfo) {
        const componentName = this.props.componentName || 'Component';
        const isObj = error != null && typeof error === 'object';
        const errName = isObj && typeof error.name === 'string' ? error.name : '';
        const errMsg = isObj && typeof error.message === 'string' ? error.message : '';
        const errorSummary = errName && errMsg
            ? `${errName}: ${errMsg}`
            : errMsg || errName || String(error);

        if (this.props.reportToLogService) {
            // Log as error so it gets captured by logService and written to the local crash log
            Logger.error(`[${componentName}] Critical error caught by boundary: ${errorSummary}`, error);
            Logger.error(`[${componentName}] Component stack:`, errorInfo.componentStack);
        } else {
            // Log as warn (not error) so handled boundary errors don't fill the local crash log
            Logger.warn(`[${componentName}] Error caught and handled by boundary: ${errorSummary}`, error);
            Logger.warn(`[${componentName}] Component stack:`, errorInfo.componentStack);
        }
        this.props.onError?.();
    }

    componentDidUpdate(prevProps: Props) {
        if (!this.state.hasError) return;
        if (didResetKeysChange(prevProps.resetKeys, this.props.resetKeys)) {
            this.reset();
        }
    }

    reset = () => {
        this.props.onReset?.();
        this.setState({ hasError: false, error: undefined });
    };

    render() {
        if (this.state.hasError) {
            const componentName = this.props.componentName || 'Component';

            if (this.props.fallbackRender) {
                return this.props.fallbackRender({
                    error: this.state.error,
                    componentName,
                    reset: this.reset,
                });
            }

            if (this.props.fallback) {
                return this.props.fallback;
            }

            return <DefaultFallback componentName={componentName} onReset={this.reset} />;
        }

        return this.props.children;
    }
}

function DefaultFallback({ componentName, onReset }: { componentName: string; onReset: () => void }) {
    const t = useT();
    return (
        <div className="h-full w-full flex items-center justify-center p-4">
            <div className="glass-panel w-full max-w-xs text-center px-5 py-4 rounded-xl">
                <p className="text-textPrimary text-sm font-medium mb-1">
                    {t('error-boundary-title', { name: componentName })}
                </p>
                <p className="text-textSecondary text-xs mb-3">
                    {t('error-boundary-body')}
                </p>
                <button
                    onClick={onReset}
                    className="glass-button text-white text-xs font-medium px-3 py-1.5 rounded-lg border border-transparent hover:bg-white/10 transition-colors"
                >
                    {t('error-boundary-reload', { name: componentName })}
                </button>
            </div>
        </div>
    );
}

function didResetKeysChange(
    prev: ReadonlyArray<unknown> | undefined,
    next: ReadonlyArray<unknown> | undefined,
): boolean {
    if (prev === next) return false;
    if (!prev || !next) return prev !== next;
    if (prev.length !== next.length) return true;
    for (let i = 0; i < prev.length; i++) {
        if (!Object.is(prev[i], next[i])) return true;
    }
    return false;
}

export default ErrorBoundary;
