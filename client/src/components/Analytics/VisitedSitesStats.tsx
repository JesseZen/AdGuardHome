import React from 'react';
import { useTranslation } from 'react-i18next';
import {
    Area,
    AreaChart,
    Bar,
    BarChart,
    CartesianGrid,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';

import Card from '../ui/Card';
import { VisitedSiteStat } from '../../initialState';

interface VisitedSitesStatsProps {
    visitedSites: VisitedSiteStat[];
    queryTrend: { time: string; value: number }[];
    timeUnits: string;
}

const QUERY_TREND_GRADIENT_ID = 'analytics-visited-sites-query-trend';
const TREND_COLOR = '#467fcf';
const TOP_DOMAIN_COLOR = '#467fcf';
const DURATION_COLOR = '#5eba00';

const formatPercent = (value: number) => `${value.toFixed(1)}%`;

const VisitedSitesStats = ({ visitedSites, queryTrend, timeUnits: _timeUnits }: VisitedSitesStatsProps) => {
    const { t } = useTranslation();
    const isEmpty = visitedSites.length === 0 && queryTrend.length === 0;

    if (isEmpty) {
        return (
            <Card title={t('analytics_module_visited_sites')} subtitle={t('analytics_dns_proxy_hint')} type="card--fill">
                <div className="analytics__empty">{t('analytics_empty')}</div>
            </Card>
        );
    }

    const topDurationSites = [...visitedSites]
        .sort((a, b) => b.count - a.count)
        .slice(0, 10);

    return (
        <Card title={t('analytics_module_visited_sites')} subtitle={t('analytics_dns_proxy_hint')} type="card--fill">
            <div className="analytics__module-inner">
                {visitedSites.length > 0 && (
                    <div className="analytics__section">
                        <ResponsiveContainer width="100%" height={300}>
                            <BarChart data={visitedSites} margin={{ top: 8, right: 8, bottom: 40, left: 8 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                <XAxis
                                    dataKey="domain"
                                    interval={0}
                                    angle={-45}
                                    textAnchor="end"
                                    height={60}
                                    tick={{ fontSize: 11 }}
                                />
                                <YAxis allowDecimals={false} />
                                <Tooltip />
                                <Bar dataKey="count" fill={TOP_DOMAIN_COLOR} isAnimationActive={false} />
                            </BarChart>
                        </ResponsiveContainer>

                        <table className="table table-sm table-striped mt-2">
                            <thead>
                                <tr>
                                    <th>{t('analytics_col_domain')}</th>
                                    <th>{t('analytics_col_count')}</th>
                                    <th>{t('analytics_col_percent')}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {visitedSites.map((site) => (
                                    <tr key={site.domain}>
                                        <td>{site.domain}</td>
                                        <td>{site.count}</td>
                                        <td>{formatPercent(site.percent)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                {queryTrend.length > 0 && (
                    <div className="analytics__section">
                        <div className="analytics__section-title">{t('analytics_query_trend')}</div>
                        <ResponsiveContainer width="100%" height={220}>
                            <AreaChart data={queryTrend} margin={{ top: 8, right: 8, bottom: 8, left: 8 }}>
                                <defs>
                                    <linearGradient id={QUERY_TREND_GRADIENT_ID} x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="0%" stopColor={TREND_COLOR} stopOpacity={0.82} />
                                        <stop offset="64%" stopColor={TREND_COLOR} stopOpacity={0.6} />
                                        <stop offset="92%" stopColor={TREND_COLOR} stopOpacity={0.16} />
                                        <stop offset="100%" stopColor={TREND_COLOR} stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                <XAxis dataKey="time" tick={{ fontSize: 11 }} />
                                <YAxis allowDecimals={false} />
                                <Tooltip />
                                <Area
                                    type="monotone"
                                    dataKey="value"
                                    strokeWidth={1}
                                    stroke={TREND_COLOR}
                                    fill={`url(#${QUERY_TREND_GRADIENT_ID})`}
                                    isAnimationActive={false}
                                    activeDot={{ r: 4, fill: TREND_COLOR }}
                                />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                )}

                {topDurationSites.length > 0 && (
                    <div className="analytics__section">
                        <div className="analytics__section-title">{t('analytics_active_duration')}</div>
                        <ResponsiveContainer width="100%" height={220}>
                            <BarChart data={topDurationSites} margin={{ top: 8, right: 8, bottom: 40, left: 8 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                <XAxis
                                    dataKey="domain"
                                    interval={0}
                                    angle={-45}
                                    textAnchor="end"
                                    height={60}
                                    tick={{ fontSize: 11 }}
                                />
                                <YAxis allowDecimals={false} />
                                <Tooltip />
                                <Bar dataKey="activeDurationMin" fill={DURATION_COLOR} isAnimationActive={false} />
                            </BarChart>
                        </ResponsiveContainer>
                        <div className="analytics__privacy-note">{t('analytics_dns_proxy_hint')}</div>
                    </div>
                )}
            </div>
        </Card>
    );
};

export default VisitedSitesStats;
