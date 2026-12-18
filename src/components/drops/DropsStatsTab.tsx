import { useState } from 'react';
import { Pause, Pickaxe, Gift, TrendingUp, Clock, Award } from 'lucide-react';
import type { DropsStatistics, DropProgressStatus } from '../../types';
import ChannelPointsLeaderboard from '../ChannelPointsLeaderboard';
import { useAppStore } from '../../stores/AppStore';
import { useT } from '../../i18n';
import { useFormat } from '../../i18n/format';

interface DropsStatsTabProps {
    statistics: DropsStatistics | null;
    dropProgress: DropProgressStatus | null;
    onStopAutomation: () => void;
    onStreamClick: (channelName: string) => void;
}

export default function DropsStatsTab({
    statistics,
    dropProgress,
    onStopAutomation,
    onStreamClick
}: DropsStatsTabProps) {
    const t = useT();
    const fmt = useFormat();
    // Stop only applies when a provider is driving; native watch-to-earn stops
    // by not watching.
    const externalDropsProvider = useAppStore((s) => s.externalDropsProvider);
    // Account-wide channel points (sum across every followed channel), reported
    // by the leaderboard below once it pulls the full balance set. Falls back to
    // the session/collected figure until that first load lands.
    const [channelPointsTotal, setChannelPointsTotal] = useState<number | null>(null);
    if (!statistics) {
        return (
            <div className="flex items-center justify-center h-full">
                <div className="text-center glass-panel p-8">
                    <Gift size={48} className="mx-auto text-textSecondary opacity-40 mb-4" />
                    <h3 className="text-lg font-bold text-textPrimary mb-2">{t('drops-stats-tab-empty-title')}</h3>
                    <p className="text-sm text-textSecondary">
                        {t('drops-stats-tab-empty-body')}
                    </p>
                </div>
            </div>
        );
    }

    return (
        <div className="h-full overflow-y-auto p-6 custom-scrollbar animate-in fade-in">
            <div className="max-w-4xl mx-auto space-y-6">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <StatCard
                        icon={<Gift size={20} />}
                        value={statistics.total_drops_claimed}
                        label={t('drops-stats-tab-drops-claimed')}
                        color="accent"
                    />
                    <StatCard
                        icon={<Award size={20} />}
                        value={fmt.number(channelPointsTotal ?? statistics.total_channel_points_earned)}
                        label={t('drops-stats-tab-channel-points')}
                        color="purple"
                    />
                    <StatCard
                        icon={<TrendingUp size={20} />}
                        value={statistics.active_campaigns}
                        label={t('drops-stats-tab-available-campaigns')}
                        color="green"
                    />
                    <StatCard
                        icon={<Clock size={20} />}
                        value={statistics.drops_in_progress}
                        label={t('drops-stats-tab-in-progress')}
                        color="blue"
                    />
                </div>

                {dropProgress?.active && dropProgress.current_channel && (
                    <div className="glass-panel p-6 border border-success/30 bg-success/5 relative overflow-hidden group">
                        <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity">
                            <Pickaxe size={80} />
                        </div>

                        <h4 className="text-[12px] font-semibold uppercase tracking-[0.14em] text-success mb-4 flex items-center gap-2">
                            <span className="relative flex h-3 w-3">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-success opacity-75"></span>
                                <span className="relative inline-flex rounded-full h-3 w-3 bg-success"></span>
                            </span>
                            {t('drops-stats-tab-collecting')}
                        </h4>

                        <div className="space-y-3 text-sm relative z-10">
                            <div className="flex justify-between items-center border-b border-success/10 pb-3">
                                <span className="text-textSecondary">{t('drops-stats-tab-channel')}</span>
                                <span className="text-textPrimary font-medium font-mono">
                                    {dropProgress.current_channel.display_name || dropProgress.current_channel.name}
                                </span>
                            </div>

                            {dropProgress.current_campaign && (
                                <div className="flex justify-between items-center border-b border-success/10 pb-3">
                                    <span className="text-textSecondary">{t('drops-stats-tab-campaign')}</span>
                                    <span className="text-textPrimary font-medium font-mono truncate max-w-[200px]">
                                        {dropProgress.current_campaign}
                                    </span>
                                </div>
                            )}

                            {dropProgress.current_drop && (
                                <>
                                    <div className="flex justify-between items-center border-b border-success/10 pb-3">
                                        <span className="text-textSecondary">{t('drops-stats-tab-current-drop')}</span>
                                        <span className="text-textPrimary font-medium font-mono truncate max-w-[200px]">
                                            {dropProgress.current_drop.drop_name}
                                        </span>
                                    </div>

                                    <div className="pt-2">
                                        <div className="flex justify-between text-xs text-textSecondary mb-2">
                                            <span>{t('drops-stats-tab-progress')}</span>
                                            <span className="font-mono text-success">
                                                {dropProgress.current_drop.current_minutes}/{dropProgress.current_drop.required_minutes}m
                                            </span>
                                        </div>
                                        <div className="h-2.5 w-full bg-black/30 rounded-full overflow-hidden">
                                            <div
                                                className="h-full rounded-full animate-progress-shimmer"
                                                style={{
                                                    width: `${Math.min(
                                                        (dropProgress.current_drop.current_minutes / dropProgress.current_drop.required_minutes) * 100,
                                                        100
                                                    )}%`
                                                }}
                                            />
                                        </div>
                                    </div>
                                </>
                            )}
                        </div>

                        {externalDropsProvider && (
                        <div className="mt-4 flex justify-end">
                            <button
                                onClick={onStopAutomation}
                                className="glass-button px-4 py-2 text-xs font-semibold text-error flex items-center gap-2"
                            >
                                <Pause size={14} />
                                {t('common-stop')}
                            </button>
                        </div>
                        )}
                    </div>
                )}

                {!dropProgress?.active && (
                    <div className="glass-panel p-6 border border-dashed border-borderLight text-center">
                        <Pickaxe size={32} className="mx-auto text-textSecondary opacity-40 mb-3" />
                        <p className="text-sm text-textSecondary">
                            {t('drops-stats-tab-idle')}
                        </p>
                    </div>
                )}

                <div className="glass-panel p-6">
                    <ChannelPointsLeaderboard
                        onStreamClick={onStreamClick}
                        onTotalsChange={(total) => setChannelPointsTotal(total)}
                    />
                </div>
            </div>
        </div>
    );
}

interface StatCardProps {
    icon: React.ReactNode;
    value: string | number;
    label: string;
    color: 'accent' | 'purple' | 'green' | 'blue';
}

function StatCard({ icon, value, label, color }: StatCardProps) {
    const colorClasses = {
        accent: 'text-accent border-accent/20 hover:border-accent/40',
        purple: 'text-highlight-purple border-highlight-purple/20 hover:border-highlight-purple/40',
        green: 'text-success border-success/20 hover:border-success/40',
        blue: 'text-info border-info/20 hover:border-info/40',
    };

    return (
        <div className={`glass-panel p-5 text-center border transition-all ${colorClasses[color]}`}>
            <div className={`mx-auto mb-2 ${colorClasses[color].split(' ')[0]}`}>
                {icon}
            </div>
            <div className="text-3xl font-bold text-textPrimary mb-1">{value}</div>
            <div className="text-xs text-textSecondary uppercase tracking-wider font-semibold">
                {label}
            </div>
        </div>
    );
}
