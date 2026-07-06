import { describe, expect, it } from 'vitest';

import { FILTERED_STATUS } from '../constants';
import {
    aggregateAll,
    aggregateBlockedSites,
    aggregateInterests,
    aggregateSessions,
    aggregateTimeHeatmap,
    aggregateVisitedSites,
    buildHabitSummary,
} from '../analytics';
import type { AnalyticsLog } from '../analytics';

const makeLog = (overrides: Partial<AnalyticsLog>): AnalyticsLog => ({
    time: '2024-01-01T10:00:00Z',
    domain: 'example.com',
    status: FILTERED_STATUS.NOT_FILTERED_NOT_FOUND,
    reason: 'NotFilteredNotFound',
    elapsedMs: 10,
    ...overrides,
});

describe('aggregateVisitedSites', () => {
    it('counts queries per domain and computes percent', () => {
        const logs: AnalyticsLog[] = [
            makeLog({ domain: 'a.com' }),
            makeLog({ domain: 'a.com' }),
            makeLog({ domain: 'b.com' }),
        ];

        const { visitedSites } = aggregateVisitedSites(logs);

        const a = visitedSites.find((s) => s.domain === 'a.com');
        const b = visitedSites.find((s) => s.domain === 'b.com');
        expect(a?.count).toBe(2);
        expect(b?.count).toBe(1);
        expect(a?.percent).toBeCloseTo((2 / 3) * 100, 5);
        expect(b?.percent).toBeCloseTo((1 / 3) * 100, 5);
    });

    it('deduplicates 5-minute buckets for activeDurationMin', () => {
        // Three logs for a.com: two within the same 5-min bucket, one in a different bucket.
        const logs: AnalyticsLog[] = [
            makeLog({ domain: 'a.com', time: '2024-01-01T10:00:00Z' }),
            makeLog({ domain: 'a.com', time: '2024-01-01T10:01:00Z' }), // same bucket
            makeLog({ domain: 'a.com', time: '2024-01-01T10:30:00Z' }), // different bucket
        ];

        const { visitedSites } = aggregateVisitedSites(logs);
        const a = visitedSites.find((s) => s.domain === 'a.com');
        expect(a?.count).toBe(3);
        expect(a?.activeDurationMin).toBe(2); // two distinct 5-min buckets
    });

    it('returns hourly queryTrend sorted ascending', () => {
        const logs: AnalyticsLog[] = [
            makeLog({ time: '2024-01-01T11:00:00Z' }),
            makeLog({ time: '2024-01-01T10:00:00Z' }),
            makeLog({ time: '2024-01-01T10:30:00Z' }),
        ];

        const { queryTrend } = aggregateVisitedSites(logs);
        expect(queryTrend.length).toBe(2);
        expect(queryTrend[0].time).toBe('2024-01-01T10:00');
        expect(queryTrend[1].time).toBe('2024-01-01T11:00');
        expect(queryTrend[0].value).toBe(2); // 10:00 and 10:30 both bucket into 10:00 hour
        expect(queryTrend[1].value).toBe(1);
    });

    it('handles empty logs without throwing', () => {
        const { visitedSites, queryTrend } = aggregateVisitedSites([]);
        expect(visitedSites).toEqual([]);
        expect(queryTrend).toEqual([]);
    });
});

describe('aggregateBlockedSites', () => {
    it('classifies blocked logs by status and returns records + frequency', () => {
        const logs: AnalyticsLog[] = [
            makeLog({ domain: 'ads.com', time: '2024-01-01T10:00:00Z', status: FILTERED_STATUS.FILTERED_BLACK_LIST }),
            makeLog({ domain: 'ads.com', time: '2024-01-01T10:05:00Z', status: FILTERED_STATUS.FILTERED_BLACK_LIST }),
            makeLog({ domain: 'adult.com', time: '2024-01-01T11:00:00Z', status: FILTERED_STATUS.FILTERED_PARENTAL }),
            makeLog({ domain: 'ok.com', time: '2024-01-01T10:00:00Z', status: FILTERED_STATUS.NOT_FILTERED_NOT_FOUND }),
            makeLog({ domain: 'r.com', time: '2024-01-01T10:00:00Z', status: FILTERED_STATUS.REWRITE }),
        ];

        const { blockedReasons, blockedRecords, blockedFrequency } = aggregateBlockedSites(logs);

        // Only FILTERED_BLACK_LIST (×2) and FILTERED_PARENTAL (×1) count.
        expect(blockedReasons).toHaveLength(2);
        const black = blockedReasons.find((r) => r.reason === FILTERED_STATUS.FILTERED_BLACK_LIST);
        const parental = blockedReasons.find((r) => r.reason === FILTERED_STATUS.FILTERED_PARENTAL);
        expect(black?.count).toBe(2);
        expect(parental?.count).toBe(1);
        expect(black?.color).toBe('#cd201f'); // red
        expect(parental?.color).toBe('#f1c40f'); // yellow

        expect(blockedRecords).toHaveLength(3);
        // Newest first
        expect(blockedRecords[0].domain).toBe('adult.com');
        // Same hour, two records
        expect(blockedFrequency.length).toBe(2);

        const total = blockedFrequency.reduce((acc, p) => acc + p.value, 0);
        expect(total).toBe(3);
    });

    it('caps blockedRecords at 200 entries', () => {
        const logs: AnalyticsLog[] = [];
        for (let i = 0; i < 250; i += 1) {
            const hh = String(i % 24).padStart(2, '0');
            logs.push(
                makeLog({
                    domain: `d${i}.com`,
                    time: `2024-01-01T${hh}:00:00Z`,
                    status: FILTERED_STATUS.FILTERED_BLACK_LIST,
                }),
            );
        }
        const { blockedRecords } = aggregateBlockedSites(logs);
        expect(blockedRecords.length).toBeLessThanOrEqual(200);
    });
});

describe('aggregateTimeHeatmap', () => {
    it('always returns 168 cells (7 × 24) ordered by day then hour', () => {
        const heatmap = aggregateTimeHeatmap([]);
        expect(heatmap).toHaveLength(168);
        expect(heatmap[0]).toEqual({ day: 0, hour: 0, count: 0 });
        expect(heatmap[167]).toEqual({ day: 6, hour: 23, count: 0 });
    });

    it('counts queries into the correct cell', () => {
        // Use the helper's local-time interpretation of getDay()/getHours()
        // so the test is timezone-independent.
        const t1 = '2024-01-01T15:00:00Z';
        const t2 = '2024-01-01T15:30:00Z';
        const logs: AnalyticsLog[] = [
            makeLog({ time: t1, domain: 'a.com' }),
            makeLog({ time: t2, domain: 'b.com' }),
        ];
        const heatmap = aggregateTimeHeatmap(logs);
        const day = new Date(t1).getDay();
        const hour = new Date(t1).getHours();
        const cell = heatmap.find((c) => c.day === day && c.hour === hour);
        expect(cell?.count).toBe(2);
    });
});

describe('aggregateSessions', () => {
    it('splits on gaps larger than 5 minutes', () => {
        const logs: AnalyticsLog[] = [
            makeLog({ time: '2024-01-01T10:00:00Z' }),
            makeLog({ time: '2024-01-01T10:04:00Z' }), // gap 4 min — same session
            makeLog({ time: '2024-01-01T10:10:00Z' }), // gap 6 min — new session
            makeLog({ time: '2024-01-01T10:20:00Z' }), // gap 10 min — new session
        ];

        const sessions = aggregateSessions(logs);
        expect(sessions.total).toBe(3);
        // First session: 10:00 → 10:04 = 4 min
        // Second session: single log → 0 min
        // Third session: single log → 0 min
        // Avg = (4 + 0 + 0) / 3 ≈ 1.33
        expect(sessions.avgDurationMin).toBeCloseTo(4 / 3, 5);
        expect(sessions.longestDurationMin).toBeCloseTo(4, 5);
    });

    it('counts a single log as a session with zero duration', () => {
        const sessions = aggregateSessions([makeLog({})]);
        expect(sessions.total).toBe(1);
        expect(sessions.avgDurationMin).toBe(0);
        expect(sessions.longestDurationMin).toBe(0);
    });

    it('returns zeros for empty input', () => {
        const sessions = aggregateSessions([]);
        expect(sessions).toEqual({ total: 0, avgDurationMin: 0, longestDurationMin: 0 });
    });
});

describe('aggregateInterests', () => {
    it('groups by tracker.category and skips empty categories', () => {
        const logs: AnalyticsLog[] = [
            makeLog({ domain: 'a.com', tracker: { id: '1', name: 'A', url: '', category: 'Advertising', source: 1, sourceData: null } }),
            makeLog({ domain: 'b.com', tracker: { id: '2', name: 'B', url: '', category: 'Advertising', source: 1, sourceData: null } }),
            makeLog({ domain: 'c.com', tracker: { id: '3', name: 'C', url: '', category: 'Social', source: 1, sourceData: null } }),
            makeLog({ domain: 'd.com', tracker: null }),
        ];

        const interests = aggregateInterests(logs);
        expect(interests).toHaveLength(2);
        expect(interests[0].category).toBe('Advertising');
        expect(interests[0].count).toBe(2);
        expect(interests[1].category).toBe('Social');
        expect(interests[1].count).toBe(1);
    });

    it('returns empty array when no trackers present', () => {
        const interests = aggregateInterests([makeLog({}), makeLog({})]);
        expect(interests).toEqual([]);
    });
});

describe('buildHabitSummary', () => {
    it('returns a non-empty English string containing key metrics', () => {
        const summary = buildHabitSummary({
            totalQueries: 1200,
            days: 30,
            peakHour: 21,
            topCategory: 'Advertising',
            nightRatio: 0.12,
        });
        expect(typeof summary).toBe('string');
        expect(summary.length).toBeGreaterThan(0);
        expect(summary).toContain('1200');
        expect(summary).toContain('21:00');
        expect(summary).toContain('Advertising');
        expect(summary).toContain('12%');
    });

    it('omits the top-category sentence when category is empty', () => {
        const summary = buildHabitSummary({
            totalQueries: 100,
            days: 1,
            peakHour: 9,
            topCategory: '',
            nightRatio: 0,
        });
        expect(summary).not.toContain('Top interest category');
    });
});

describe('aggregateAll', () => {
    it('does not manufacture displayable data for empty logs', () => {
        const aggregated = aggregateAll([]);

        expect(aggregated.timeHeatmap).toEqual([]);
        expect(aggregated.habitSummary).toBe('');
        expect(aggregated.behaviorInsights).toEqual([]);
    });
});
