import React from 'react';
import { useTranslation } from 'react-i18next';

import Card from '../ui/Card';
import Heatmap from './Heatmap';
import { AnalyticsTimeRange, SessionsStats, TimeHeatmap } from '../../initialState';

interface OnlineTimeStatsProps {
    heatmap: TimeHeatmap;
    sessions: SessionsStats;
    timeRange: AnalyticsTimeRange;
}

const OnlineTimeStats = ({ heatmap, sessions, timeRange: _timeRange }: OnlineTimeStatsProps) => {
    const { t } = useTranslation();
    const isEmpty = heatmap.length === 0 && sessions.total === 0;

    return (
        <Card title={t('analytics_module_online_time')} subtitle={t('analytics_dns_proxy_hint')} type="card--fill">
            {isEmpty ? (
                <div className="analytics__empty">{t('analytics_empty')}</div>
            ) : (
                <div className="analytics__module-inner">
                    <div className="analytics__section">
                        <div className="analytics__section-title">{t('analytics_heatmap')}</div>
                        <Heatmap data={heatmap} />
                    </div>

                    <div className="analytics__section">
                        <div className="analytics__section-title">{t('analytics_sessions')}</div>
                        <div className="analytics__stat-row">
                            <div className="analytics__stat-card">
                                <div className="analytics__stat-label">{t('analytics_total_sessions')}</div>
                                <div className="analytics__stat-value">{sessions.total}</div>
                            </div>
                            <div className="analytics__stat-card">
                                <div className="analytics__stat-label">{t('analytics_avg_session')}</div>
                                <div className="analytics__stat-value">
                                    {t('analytics_minutes_short', { count: Math.round(sessions.avgDurationMin) })}
                                </div>
                            </div>
                            <div className="analytics__stat-card">
                                <div className="analytics__stat-label">{t('analytics_longest_session')}</div>
                                <div className="analytics__stat-value">
                                    {t('analytics_minutes_short', { count: Math.round(sessions.longestDurationMin) })}
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="analytics__privacy-note">{t('analytics_dns_proxy_hint')}</div>
                </div>
            )}
        </Card>
    );
};

export default OnlineTimeStats;
