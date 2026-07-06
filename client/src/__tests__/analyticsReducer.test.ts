import { describe, expect, it } from 'vitest';

import analytics from '../reducers/analytics';
import { getAnalyticsFailure, getAnalyticsSuccess, setAnalyticsTimeRange } from '../actions/analytics';

describe('analytics reducer', () => {
    it('clears stale aggregate data after a refresh failure', () => {
        const loadedState = analytics(
            undefined,
            getAnalyticsSuccess({
                timeRange: 'week',
                lastUpdated: 1704672000000,
                visitedSites: [{ domain: 'example.com', count: 1, percent: 100, activeDurationMin: 1 }],
                queryTrend: [{ time: '2024-01-07T12:00', value: 1 }],
                blockedReasons: [{ reason: 'FilteredBlackList', label: 'Blocked', count: 1, color: '#cd201f' }],
                blockedRecords: [
                    {
                        time: '2024-01-07T12:00:00Z',
                        domain: 'ads.example',
                        reason: 'FilteredBlackList',
                        reasonLabel: 'Blocked',
                    },
                ],
                blockedFrequency: [{ time: '2024-01-07T12:00', value: 1 }],
                siteDetails: [
                    {
                        domain: 'example.com',
                        count: 1,
                        avgElapsedMs: 10,
                        firstSeen: '2024-01-07T12:00:00Z',
                        lastSeen: '2024-01-07T12:00:00Z',
                        activeHours: [12],
                        category: '',
                    },
                ],
                timeHeatmap: [{ day: 0, hour: 12, count: 1 }],
                sessions: { total: 1, avgDurationMin: 0, longestDurationMin: 0 },
                interests: [{ category: 'Advertising', count: 1 }],
                habitSummary: 'summary',
                behaviorInsights: [
                    {
                        key: 'peakHour',
                        label: 'Peak hour',
                        value: '12:00',
                        hint: 'Most active hour',
                    },
                ],
            }),
        );
        const changedRangeState = analytics(loadedState, setAnalyticsTimeRange('month'));

        const failedState = analytics(changedRangeState, getAnalyticsFailure());

        expect(failedState.timeRange).toBe('month');
        expect(failedState.error).toBe('fetch_failed');
        expect(failedState.lastUpdated).toBeNull();
        expect(failedState.visitedSites).toEqual([]);
        expect(failedState.queryTrend).toEqual([]);
        expect(failedState.blockedReasons).toEqual([]);
        expect(failedState.blockedRecords).toEqual([]);
        expect(failedState.blockedFrequency).toEqual([]);
        expect(failedState.siteDetails).toEqual([]);
        expect(failedState.timeHeatmap).toEqual([]);
        expect(failedState.sessions).toEqual({ total: 0, avgDurationMin: 0, longestDurationMin: 0 });
        expect(failedState.interests).toEqual([]);
        expect(failedState.habitSummary).toBe('');
        expect(failedState.behaviorInsights).toEqual([]);
    });
});
