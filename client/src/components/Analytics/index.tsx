import React, { useEffect, useMemo } from 'react';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import PageTitle from '../ui/PageTitle';
import Loading from '../ui/Loading';
import Card from '../ui/Card';
import { RootState, AnalyticsData, AnalyticsTimeRange } from '../../initialState';

import VisitedSitesStats from './VisitedSitesStats';
import BlockedSitesStats from './BlockedSitesStats';
import SiteDetailsTable from './SiteDetailsTable';
import OnlineTimeStats from './OnlineTimeStats';
import SmartInsights from './SmartInsights';
import './Analytics.css';

interface AnalyticsProps {
    analytics: AnalyticsData;
    getAnalytics: (...args: unknown[]) => unknown;
    setAnalyticsTimeRange: (...args: unknown[]) => unknown;
}

const TIME_RANGE_OPTIONS: { value: AnalyticsTimeRange; labelKey: string }[] = [
    { value: 'day', labelKey: 'analytics_time_range_day' },
    { value: 'week', labelKey: 'analytics_time_range_week' },
    { value: 'month', labelKey: 'analytics_time_range_month' },
];

const formatLastUpdated = (ts: number | null, t: (key: string, opts?: any) => string) => {
    if (!ts) return '';
    const dateStr = new Date(ts).toLocaleString();
    return t('analytics_last_updated', { time: dateStr });
};

const Analytics = ({ analytics, getAnalytics, setAnalyticsTimeRange }: AnalyticsProps) => {
    const { t } = useTranslation();
    const stats = useSelector((state: RootState) => state.stats);

    useEffect(() => {
        getAnalytics(analytics.timeRange);
        // Run only on mount.
    }, []);

    const handleTimeRangeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const newRange = e.target.value as AnalyticsTimeRange;
        setAnalyticsTimeRange(newRange);
        getAnalytics(newRange);
    };

    const handleRefresh = () => {
        getAnalytics(analytics.timeRange);
    };

    const hasData = useMemo(() => {
        return (
            analytics.visitedSites.length > 0 ||
            analytics.queryTrend.length > 0 ||
            analytics.blockedReasons.length > 0 ||
            analytics.blockedRecords.length > 0 ||
            analytics.blockedFrequency.length > 0 ||
            analytics.siteDetails.length > 0 ||
            analytics.timeHeatmap.length > 0 ||
            analytics.sessions.total > 0 ||
            analytics.interests.length > 0 ||
            analytics.behaviorInsights.length > 0
        );
    }, [analytics]);

    return (
        <>
            <PageTitle title={t('analytics')} subtitle={t('analytics_subtitle')}>
                <div className="analytics__controls">
                    <select
                        className="form-control custom-select"
                        value={analytics.timeRange}
                        onChange={handleTimeRangeChange}
                        aria-label={t('analytics_subtitle')}>
                        {TIME_RANGE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                                {t(opt.labelKey)}
                            </option>
                        ))}
                    </select>
                    <button
                        type="button"
                        className="btn btn-outline-primary btn-sm"
                        onClick={handleRefresh}
                        disabled={analytics.processing}>
                        {t('analytics_refresh')}
                    </button>
                </div>
            </PageTitle>

            {analytics.processing && <Loading />}

            {!analytics.processing && !hasData && (
                <div className="row row-cards">
                    <div className="col-lg-12">
                        <Card title={t('analytics')}>
                            <div className="analytics__empty">{t('analytics_empty')}</div>
                        </Card>
                    </div>
                </div>
            )}

            {!analytics.processing && hasData && (
                <div className="row row-cards analytics">
                    <div className="col-lg-12 analytics__module">
                        <VisitedSitesStats
                            visitedSites={analytics.visitedSites}
                            queryTrend={analytics.queryTrend}
                            timeUnits={stats?.timeUnits || 'hours'}
                        />
                    </div>

                    <div className="col-lg-12 analytics__module">
                        <BlockedSitesStats
                            blockedReasons={analytics.blockedReasons}
                            blockedRecords={analytics.blockedRecords}
                            blockedFrequency={analytics.blockedFrequency}
                        />
                    </div>

                    <div className="col-lg-12 analytics__module">
                        <SiteDetailsTable details={analytics.siteDetails} />
                    </div>

                    <div className="col-lg-12 analytics__module">
                        <OnlineTimeStats
                            heatmap={analytics.timeHeatmap}
                            sessions={analytics.sessions}
                            timeRange={analytics.timeRange}
                        />
                    </div>

                    <div className="col-lg-12 analytics__module">
                        <SmartInsights
                            interests={analytics.interests}
                            habitSummary={analytics.habitSummary}
                            behaviorInsights={analytics.behaviorInsights}
                        />
                    </div>

                    <div className="col-lg-12">
                        <Card title={t('analytics_privacy_note').split('.')[0]}>
                            <div className="analytics__privacy-note">{t('analytics_privacy_note')}</div>
                            <div className="analytics__last-updated">
                                {formatLastUpdated(analytics.lastUpdated, t)}
                            </div>
                        </Card>
                    </div>
                </div>
            )}
        </>
    );
};

export default Analytics;
