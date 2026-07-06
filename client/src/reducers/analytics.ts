import { handleActions } from 'redux-actions';

import * as actions from '../actions/analytics';
import { initialState, AnalyticsData } from '../initialState';

const defaultState: AnalyticsData = {
    ...(initialState.analytics as AnalyticsData),
};

const emptyAnalyticsData = {
    lastUpdated: null,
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

const analytics = handleActions(
    {
        [actions.getAnalyticsRequest.toString()]: (state: AnalyticsData) => ({
            ...state,
            processing: true,
            error: null,
        }),
        [actions.getAnalyticsFailure.toString()]: (state: AnalyticsData) => ({
            ...state,
            ...emptyAnalyticsData,
            processing: false,
            error: 'fetch_failed',
        }),
        [actions.getAnalyticsSuccess.toString()]: (state: AnalyticsData, { payload }: any) => ({
            ...state,
            ...payload,
            processing: false,
            error: null,
        }),
        [actions.setAnalyticsTimeRange.toString()]: (state: AnalyticsData, { payload }: any) => ({
            ...state,
            timeRange: payload,
        }),
    },
    defaultState,
);

export default analytics;
