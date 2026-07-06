import React from 'react';
import { useTranslation } from 'react-i18next';
import {
    PolarAngleAxis,
    PolarGrid,
    PolarRadiusAxis,
    Radar,
    RadarChart,
    ResponsiveContainer,
    Tooltip,
} from 'recharts';

import Card from '../ui/Card';
import { BehaviorInsight, InterestStat } from '../../initialState';

interface SmartInsightsProps {
    interests: InterestStat[];
    habitSummary: string;
    behaviorInsights: BehaviorInsight[];
}

const MAX_INTERESTS = 8;
const RADAR_COLOR = '#467fcf';

const SmartInsights = ({ interests, habitSummary, behaviorInsights }: SmartInsightsProps) => {
    const { t } = useTranslation();
    const isEmpty = interests.length === 0 && !habitSummary && behaviorInsights.length === 0;

    const radarData = [...interests]
        .sort((a, b) => b.count - a.count)
        .slice(0, MAX_INTERESTS)
        .map((item) => ({ category: item.category, value: item.count }));

    return (
        <Card title={t('analytics_module_smart_insights')} type="card--fill">
            {isEmpty ? (
                <div className="analytics__empty">{t('analytics_empty')}</div>
            ) : (
                <div className="analytics__module-inner">
                    <div className="analytics__section">
                        <div className="analytics__section-title">{t('analytics_habit_summary')}</div>
                        {habitSummary ? (
                            <div className="analytics__habit-summary">{habitSummary}</div>
                        ) : (
                            <div className="analytics__empty">{t('analytics_empty')}</div>
                        )}
                    </div>

                    <div className="analytics__section">
                        <div className="analytics__section-title">{t('analytics_interests')}</div>
                        {radarData.length === 0 ? (
                            <div className="analytics__empty">{t('analytics_empty')}</div>
                        ) : (
                            <ResponsiveContainer width="100%" height={300}>
                                <RadarChart data={radarData}>
                                    <PolarGrid />
                                    <PolarAngleAxis dataKey="category" />
                                    <PolarRadiusAxis />
                                    <Radar
                                        dataKey="value"
                                        stroke={RADAR_COLOR}
                                        fill={RADAR_COLOR}
                                        fillOpacity={0.5}
                                        isAnimationActive={false}
                                    />
                                    <Tooltip />
                                </RadarChart>
                            </ResponsiveContainer>
                        )}
                    </div>

                    <div className="analytics__section">
                        <div className="analytics__section-title">{t('analytics_behavior_insights')}</div>
                        {behaviorInsights.length === 0 ? (
                            <div className="analytics__empty">{t('analytics_empty')}</div>
                        ) : (
                            <div className="analytics__insights-grid">
                                {behaviorInsights.map((insight) => (
                                    <div className="analytics__insight-card" key={insight.key}>
                                        <div className="analytics__insight-label">{t(insight.label)}</div>
                                        <div className="analytics__insight-value">{insight.value}</div>
                                        <div className="analytics__insight-hint">{t(insight.hint)}</div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </Card>
    );
};

export default SmartInsights;
