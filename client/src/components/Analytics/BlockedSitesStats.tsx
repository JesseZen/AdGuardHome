import React from 'react';
import { useTranslation } from 'react-i18next';
import {
    Bar,
    BarChart,
    CartesianGrid,
    Cell,
    Legend,
    Pie,
    PieChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';

import Card from '../ui/Card';
import { BlockedReasonStat, BlockedRecord } from '../../initialState';

interface BlockedSitesStatsProps {
    blockedReasons: BlockedReasonStat[];
    blockedRecords: BlockedRecord[];
    blockedFrequency: { time: string; value: number }[];
}

const FREQUENCY_COLOR = '#cd201f';
const MAX_RECORDS = 50;

const BlockedSitesStats = ({ blockedReasons, blockedRecords, blockedFrequency }: BlockedSitesStatsProps) => {
    const { t } = useTranslation();
    const isEmpty =
        blockedReasons.length === 0 && blockedRecords.length === 0 && blockedFrequency.length === 0;

    if (isEmpty) {
        return (
            <Card title={t('analytics_module_blocked_sites')} type="card--fill">
                <div className="analytics__empty">{t('analytics_empty')}</div>
            </Card>
        );
    }

    const pieData = blockedReasons.map((reason) => ({
        name: t(reason.label),
        value: reason.count,
        color: reason.color,
    }));

    const recordsToShow = blockedRecords.slice(0, MAX_RECORDS);

    return (
        <Card title={t('analytics_module_blocked_sites')} type="card--fill">
            <div className="analytics__module-inner">
                {blockedReasons.length > 0 && (
                    <div className="analytics__section">
                        <div className="analytics__section-title">{t('analytics_blocked_reasons')}</div>
                        <ResponsiveContainer width="100%" height={260}>
                            <PieChart>
                                <Pie
                                    data={pieData}
                                    dataKey="value"
                                    nameKey="name"
                                    cx="50%"
                                    cy="50%"
                                    outerRadius={80}
                                    innerRadius={40}
                                    isAnimationActive={false}>
                                    {pieData.map((entry) => (
                                        <Cell key={entry.name} fill={entry.color} />
                                    ))}
                                </Pie>
                                <Tooltip />
                                <Legend />
                            </PieChart>
                        </ResponsiveContainer>
                    </div>
                )}

                {blockedFrequency.length > 0 && (
                    <div className="analytics__section">
                        <div className="analytics__section-title">{t('analytics_blocked_frequency')}</div>
                        <ResponsiveContainer width="100%" height={220}>
                            <BarChart data={blockedFrequency} margin={{ top: 8, right: 8, bottom: 8, left: 8 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                <XAxis dataKey="time" tick={{ fontSize: 11 }} />
                                <YAxis allowDecimals={false} />
                                <Tooltip />
                                <Bar dataKey="value" fill={FREQUENCY_COLOR} isAnimationActive={false} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                )}

                <div className="analytics__section">
                    <div className="analytics__section-title">{t('analytics_blocked_records')}</div>
                    {blockedRecords.length === 0 ? (
                        <div className="analytics__empty">{t('analytics_empty')}</div>
                    ) : (
                        <div className="analytics__table-wrap">
                            <table className="table table-sm table-striped">
                                <thead>
                                    <tr>
                                        <th>{t('analytics_col_time')}</th>
                                        <th>{t('analytics_col_domain')}</th>
                                        <th>{t('analytics_col_reason')}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {recordsToShow.map((record, idx) => (
                                        <tr key={`${record.time}-${record.domain}-${idx}`}>
                                            <td className="analytics__cell-time">
                                                {new Date(record.time).toLocaleString()}
                                            </td>
                                            <td className="analytics__cell-domain" title={record.domain}>
                                                {record.domain}
                                            </td>
                                            <td className="analytics__cell-reason">{t(record.reasonLabel)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>
        </Card>
    );
};

export default BlockedSitesStats;
