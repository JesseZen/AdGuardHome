import {
    DAY,
    FILTERED_STATUS,
    FILTERED_STATUS_TO_META_MAP,
    QUERY_STATUS_COLORS,
    STATUS_COLORS,
} from './constants';
import {
    AnalyticsTimeRange,
    BehaviorInsight,
    BlockedRecord,
    BlockedReasonStat,
    InterestStat,
    SessionsStats,
    SiteDetail,
    TimeHeatmap,
    VisitedSiteStat,
} from '../initialState';

export type AnalyticsLog = {
    time: string;
    domain: string;
    status: string;
    reason: string;
    elapsedMs: number;
    client?: string;
    client_id?: string;
    client_info?: any;
    tracker?: { id: string; name: string; url: string; category: string; source: number; sourceData: any } | null;
};

export type AggregatedAnalytics = {
    visitedSites: VisitedSiteStat[];
    queryTrend: { time: string; value: number }[];
    blockedReasons: BlockedReasonStat[];
    blockedRecords: BlockedRecord[];
    blockedFrequency: { time: string; value: number }[];
    siteDetails: SiteDetail[];
    timeHeatmap: TimeHeatmap;
    sessions: SessionsStats;
    interests: InterestStat[];
    habitSummary: string;
    behaviorInsights: BehaviorInsight[];
};

const FIVE_MIN_MS = 5 * 60 * 1000;
const TOP_DOMAINS_LIMIT = 20;
const BLOCKED_RECORDS_LIMIT = 200;

// Statuses that should be considered "blocked" (RED or YELLOW per FILTERED_STATUS_TO_META_MAP).
// Note: safesearch (YELLOW) is intentionally excluded per spec — only true blocking statuses count.
const BLOCKED_STATUSES = [
    FILTERED_STATUS.FILTERED_BLACK_LIST,
    FILTERED_STATUS.FILTERED_BLOCKED_SERVICE,
    FILTERED_STATUS.FILTERED_SAFE_BROWSING,
    FILTERED_STATUS.FILTERED_PARENTAL,
];

const colorNameToHex = (colorName: string): string => {
    if (colorName === QUERY_STATUS_COLORS.BLUE) return STATUS_COLORS.blue;
    if (colorName === QUERY_STATUS_COLORS.RED) return STATUS_COLORS.red;
    if (colorName === QUERY_STATUS_COLORS.GREEN) return STATUS_COLORS.green;
    if (colorName === QUERY_STATUS_COLORS.YELLOW) return STATUS_COLORS.yellow;
    return STATUS_COLORS.blue;
};

const isBlocked = (log: AnalyticsLog): boolean => BLOCKED_STATUSES.includes(log.status);

const getHourBucket = (time: string): string => {
    // Truncate ISO time string to the hour, e.g. '2024-01-02T13:45:00Z' -> '2024-01-02T13:00'
    // Use the first 13 chars ('YYYY-MM-DDTHH') then append ':00'.
    return `${time.slice(0, 13)}:00`;
};

const getTimestamp = (time: string): number => {
    const parsed = new Date(time).getTime();
    return Number.isNaN(parsed) ? 0 : parsed;
};

/**
 * Aggregates Top queried domains (visited sites) and the per-hour query trend.
 *
 * - visitedSites: top 20 domains sorted by query count desc; percent = count/total*100;
 *   activeDurationMin = number of distinct 5-minute buckets where the domain had a query.
 * - queryTrend: per-hour bucket counts across ALL logs, ascending by time.
 */
export const aggregateVisitedSites = (
    logs: AnalyticsLog[],
): { visitedSites: VisitedSiteStat[]; queryTrend: { time: string; value: number }[] } => {
    const totalQueries = logs.length;

    const domainCount = new Map<string, number>();
    const domainBuckets = new Map<string, Set<number>>();

    logs.forEach((log) => {
        const { domain } = log;
        domainCount.set(domain, (domainCount.get(domain) || 0) + 1);
        const bucket = Math.floor(getTimestamp(log.time) / FIVE_MIN_MS);
        if (!domainBuckets.has(domain)) {
            domainBuckets.set(domain, new Set());
        }
        domainBuckets.get(domain)?.add(bucket);
    });

    const visitedSites: VisitedSiteStat[] = Array.from(domainCount.entries())
        .map(([domain, count]) => ({
            domain,
            count,
            percent: totalQueries > 0 ? (count / totalQueries) * 100 : 0,
            activeDurationMin: domainBuckets.get(domain)?.size || 0,
        }))
        .sort((a, b) => b.count - a.count)
        .slice(0, TOP_DOMAINS_LIMIT);

    const trendMap = new Map<string, number>();
    logs.forEach((log) => {
        const bucket = getHourBucket(log.time);
        trendMap.set(bucket, (trendMap.get(bucket) || 0) + 1);
    });

    const queryTrend = Array.from(trendMap.entries())
        .map(([time, value]) => ({ time, value }))
        .sort((a, b) => (a.time < b.time ? -1 : 1));

    return { visitedSites, queryTrend };
};

/**
 * Aggregates blocked-sites data: per-reason counts, individual blocked records
 * (newest first, max 200), and per-hour blocked frequency.
 */
export const aggregateBlockedSites = (
    logs: AnalyticsLog[],
): {
    blockedReasons: BlockedReasonStat[];
    blockedRecords: BlockedRecord[];
    blockedFrequency: { time: string; value: number }[];
} => {
    const blocked = logs.filter(isBlocked);

    const reasonMap = new Map<string, { count: number; label: string; color: string }>();
    blocked.forEach((log) => {
        const meta = FILTERED_STATUS_TO_META_MAP[log.status];
        const label = meta?.LABEL || log.reason || log.status;
        const color = meta ? colorNameToHex(meta.COLOR) : STATUS_COLORS.red;
        const existing = reasonMap.get(log.status);
        if (existing) {
            existing.count += 1;
        } else {
            reasonMap.set(log.status, { count: 1, label, color });
        }
    });

    const blockedReasons: BlockedReasonStat[] = Array.from(reasonMap.entries())
        .map(([reason, { count, label, color }]) => ({ reason, label, count, color }))
        .sort((a, b) => b.count - a.count);

    const blockedRecords: BlockedRecord[] = blocked
        .map((log) => {
            const meta = FILTERED_STATUS_TO_META_MAP[log.status];
            return {
                time: log.time,
                domain: log.domain,
                reason: log.status,
                reasonLabel: meta?.LABEL || log.reason || log.status,
            };
        })
        .sort((a, b) => (a.time < b.time ? 1 : -1))
        .slice(0, BLOCKED_RECORDS_LIMIT);

    const frequencyMap = new Map<string, number>();
    blocked.forEach((log) => {
        const bucket = getHourBucket(log.time);
        frequencyMap.set(bucket, (frequencyMap.get(bucket) || 0) + 1);
    });

    const blockedFrequency = Array.from(frequencyMap.entries())
        .map(([time, value]) => ({ time, value }))
        .sort((a, b) => (a.time < b.time ? -1 : 1));

    return { blockedReasons, blockedRecords, blockedFrequency };
};

/**
 * Aggregates per-domain details: count, avg DNS time (elapsedMs), first/last seen,
 * active hours (0-23), and tracker category.
 */
export const aggregateSiteDetails = (logs: AnalyticsLog[]): SiteDetail[] => {
    const detailMap = new Map<
        string,
        {
            count: number;
            elapsedTotal: number;
            firstSeen: string;
            lastSeen: string;
            activeHours: Set<number>;
            category: string;
        }
    >();

    logs.forEach((log) => {
        const { domain } = log;
        const existing = detailMap.get(domain);
        if (existing) {
            existing.count += 1;
            existing.elapsedTotal += log.elapsedMs || 0;
            if (log.time < existing.firstSeen) existing.firstSeen = log.time;
            if (log.time > existing.lastSeen) existing.lastSeen = log.time;
            existing.activeHours.add(new Date(log.time).getHours());
            if (!existing.category && log.tracker?.category) {
                existing.category = log.tracker.category;
            }
        } else {
            detailMap.set(domain, {
                count: 1,
                elapsedTotal: log.elapsedMs || 0,
                firstSeen: log.time,
                lastSeen: log.time,
                activeHours: new Set([new Date(log.time).getHours()]),
                category: log.tracker?.category || '',
            });
        }
    });

    return Array.from(detailMap.entries())
        .map(([domain, info]) => ({
            domain,
            count: info.count,
            avgElapsedMs: info.count > 0 ? info.elapsedTotal / info.count : 0,
            firstSeen: info.firstSeen,
            lastSeen: info.lastSeen,
            activeHours: Array.from(info.activeHours).sort((a, b) => a - b),
            category: info.category,
        }))
        .sort((a, b) => b.count - a.count);
};

/**
 * Builds a 7×24 (day-of-week × hour) heatmap of query counts. Always returns
 * 168 cells, ordered by day then hour. Zero-count cells are included.
 */
export const aggregateTimeHeatmap = (logs: AnalyticsLog[]): TimeHeatmap => {
    const counts = new Map<string, number>();
    logs.forEach((log) => {
        const d = new Date(log.time);
        const day = d.getDay();
        const hour = d.getHours();
        const key = `${day}-${hour}`;
        counts.set(key, (counts.get(key) || 0) + 1);
    });

    const heatmap: TimeHeatmap = [];
    for (let day = 0; day < 7; day += 1) {
        for (let hour = 0; hour < 24; hour += 1) {
            const key = `${day}-${hour}`;
            heatmap.push({ day, hour, count: counts.get(key) || 0 });
        }
    }
    return heatmap;
};

/**
 * Infers browsing sessions from query timestamps. Consecutive queries with a
 * gap ≤ 5 minutes belong to the same session. A single-query session has
 * duration 0 but still counts.
 */
export const aggregateSessions = (logs: AnalyticsLog[]): SessionsStats => {
    if (logs.length === 0) {
        return { total: 0, avgDurationMin: 0, longestDurationMin: 0 };
    }

    const sorted = [...logs].sort((a, b) => (a.time < b.time ? -1 : 1));
    const spansMs: number[] = [];
    let sessionStart = getTimestamp(sorted[0].time);
    let sessionEnd = sessionStart;

    for (let i = 1; i < sorted.length; i += 1) {
        const ts = getTimestamp(sorted[i].time);
        if (ts - sessionEnd > FIVE_MIN_MS) {
            spansMs.push(sessionEnd - sessionStart);
            sessionStart = ts;
            sessionEnd = ts;
        } else {
            sessionEnd = ts;
        }
    }
    spansMs.push(sessionEnd - sessionStart);

    const total = spansMs.length;
    const avgMs = spansMs.reduce((acc, s) => acc + s, 0) / total;
    const longestMs = Math.max(...spansMs);

    return {
        total,
        avgDurationMin: avgMs / (60 * 1000),
        longestDurationMin: longestMs / (60 * 1000),
    };
};

/**
 * Aggregates interest categories based on tracker.category. Logs with no
 * tracker or an empty category are skipped.
 */
export const aggregateInterests = (logs: AnalyticsLog[]): InterestStat[] => {
    const categoryCount = new Map<string, number>();
    logs.forEach((log) => {
        const category = log.tracker?.category;
        if (!category) return;
        categoryCount.set(category, (categoryCount.get(category) || 0) + 1);
    });

    return Array.from(categoryCount.entries())
        .map(([category, count]) => ({ category, count }))
        .sort((a, b) => b.count - a.count);
};

/**
 * Builds a natural-language habit summary string (English). The UI may also
 * localize this; here we return a concise English sentence.
 */
export const buildHabitSummary = (params: {
    totalQueries: number;
    days: number;
    peakHour: number;
    topCategory: string;
    nightRatio: number;
}): string => {
    const { totalQueries, days, peakHour, topCategory, nightRatio } = params;
    const perDay = days > 0 ? Math.round(totalQueries / days) : totalQueries;
    const peakHourStr = `${String(peakHour).padStart(2, '0')}:00`;
    const nightPct = Math.round(nightRatio * 100);

    const parts: string[] = [`You made ${totalQueries} DNS queries (≈${perDay}/day).`];
    parts.push(`Your peak activity is around ${peakHourStr}.`);
    if (topCategory) {
        parts.push(`Top interest category: ${topCategory}.`);
    }
    parts.push(`Nighttime (22:00–06:00) activity: ${nightPct}%.`);

    return parts.join(' ');
};

/**
 * Builds four behavior-insight cards: night ratio, weekend ratio, block rate, peak hour.
 * `label` and `hint` are i18n keys; the UI translates them. `value` is a
 * pre-formatted display string.
 */
export const buildBehaviorInsights = (params: {
    nightRatio: number;
    weekendRatio: number;
    blockRatio: number;
    peakHour: number;
}): BehaviorInsight[] => {
    const { nightRatio, weekendRatio, blockRatio, peakHour } = params;
    return [
        {
            key: 'night_ratio',
            label: 'analytics_insight_night_ratio',
            value: `${Math.round(nightRatio * 100)}%`,
            hint: 'analytics_insight_night_ratio',
        },
        {
            key: 'weekend_ratio',
            label: 'analytics_insight_weekend_ratio',
            value: `${Math.round(weekendRatio * 100)}%`,
            hint: 'analytics_insight_weekend_ratio',
        },
        {
            key: 'block_ratio',
            label: 'analytics_insight_block_ratio',
            value: `${Math.round(blockRatio * 100)}%`,
            hint: 'analytics_insight_block_ratio',
        },
        {
            key: 'peak_hour',
            label: 'analytics_insight_peak_hour',
            value: `${String(peakHour).padStart(2, '0')}:00`,
            hint: 'analytics_insight_peak_hour',
        },
    ];
};

// ---- Shared helpers used by aggregateAll ----

const computePeakHour = (logs: AnalyticsLog[]): number => {
    const hourCounts = new Array(24).fill(0);
    logs.forEach((log) => {
        const h = new Date(log.time).getHours();
        if (h >= 0 && h < 24) hourCounts[h] += 1;
    });
    let peak = 0;
    let max = -1;
    for (let h = 0; h < 24; h += 1) {
        if (hourCounts[h] > max) {
            max = hourCounts[h];
            peak = h;
        }
    }
    return peak;
};

const computeNightRatio = (logs: AnalyticsLog[]): number => {
    if (logs.length === 0) return 0;
    let night = 0;
    logs.forEach((log) => {
        const h = new Date(log.time).getHours();
        if (h >= 22 || h <= 5) night += 1;
    });
    return night / logs.length;
};

const computeWeekendRatio = (logs: AnalyticsLog[]): number => {
    if (logs.length === 0) return 0;
    let weekend = 0;
    logs.forEach((log) => {
        const d = new Date(log.time).getDay();
        if (d === 0 || d === 6) weekend += 1;
    });
    return weekend / logs.length;
};

const computeBlockRatio = (logs: AnalyticsLog[]): number => {
    if (logs.length === 0) return 0;
    return logs.filter(isBlocked).length / logs.length;
};

const computeDaysSpan = (logs: AnalyticsLog[]): number => {
    if (logs.length === 0) return 1;
    const timestamps = logs.map((log) => getTimestamp(log.time)).filter((t) => !Number.isNaN(t));
    if (timestamps.length === 0) return 1;
    const min = Math.min(...timestamps);
    const max = Math.max(...timestamps);
    const days = (max - min) / DAY;
    return days < 1 ? 1 : Math.round(days);
};

/**
 * Top-level convenience: runs every aggregation function and derives the
 * habit summary + behavior insights from shared statistics.
 */
export const aggregateAll = (logs: AnalyticsLog[]): AggregatedAnalytics => {
    if (logs.length === 0) {
        return {
            visitedSites: [],
            queryTrend: [],
            blockedReasons: [],
            blockedRecords: [],
            blockedFrequency: [],
            siteDetails: [],
            timeHeatmap: [],
            sessions: { total: 0, avgDurationMin: 0, longestDurationMin: 0 },
            interests: [],
            habitSummary: '',
            behaviorInsights: [],
        };
    }

    const { visitedSites, queryTrend } = aggregateVisitedSites(logs);
    const { blockedReasons, blockedRecords, blockedFrequency } = aggregateBlockedSites(logs);
    const siteDetails = aggregateSiteDetails(logs);
    const timeHeatmap = aggregateTimeHeatmap(logs);
    const sessions = aggregateSessions(logs);
    const interests = aggregateInterests(logs);

    const totalQueries = logs.length;
    const peakHour = computePeakHour(logs);
    const nightRatio = computeNightRatio(logs);
    const weekendRatio = computeWeekendRatio(logs);
    const blockRatio = computeBlockRatio(logs);
    const days = computeDaysSpan(logs);
    const topCategory = interests.length > 0 ? interests[0].category : '';

    const habitSummary = buildHabitSummary({
        totalQueries,
        days,
        peakHour,
        topCategory,
        nightRatio,
    });

    const behaviorInsights = buildBehaviorInsights({
        nightRatio,
        weekendRatio,
        blockRatio,
        peakHour,
    });

    return {
        visitedSites,
        queryTrend,
        blockedReasons,
        blockedRecords,
        blockedFrequency,
        siteDetails,
        timeHeatmap,
        sessions,
        interests,
        habitSummary,
        behaviorInsights,
    };
};

// Re-export the time-range type for actions/reducer imports.
export type { AnalyticsTimeRange };
