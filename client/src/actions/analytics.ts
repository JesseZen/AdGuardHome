import { createAction } from 'redux-actions';

import apiClient from '../api/Api';
import { aggregateAll, type AnalyticsLog } from '../helpers/analytics';
import { findAddressType, isIpInCidr, normalizeLogs, separateIpsAndCidrs, sortClients } from '../helpers/helpers';
import { addErrorToast } from './toasts';
import type { AnalyticsTimeRange, Client, RootState } from '../initialState';
import { ADDRESS_TYPES, DAY } from '../helpers/constants';
import { getClientsFailure, getClientsRequest, getClientsSuccess } from './index';

export const getAnalyticsRequest = createAction('GET_ANALYTICS_REQUEST');
export const getAnalyticsFailure = createAction('GET_ANALYTICS_FAILURE');
export const getAnalyticsSuccess = createAction('GET_ANALYTICS_SUCCESS');
export const setAnalyticsTimeRange = createAction('SET_ANALYTICS_TIME_RANGE');

const TIME_RANGE_DAYS: Record<AnalyticsTimeRange, number> = {
    day: 1,
    week: 7,
    month: 30,
};

const getLogTimestamp = (log: AnalyticsLog): number | null => {
    const timestamp = new Date(log.time).getTime();
    return Number.isNaN(timestamp) ? null : timestamp;
};

const buildQueryLogParams = (olderThan?: string) => ({
    search: '',
    response_status: 'all',
    ...(olderThan ? { older_than: olderThan } : {}),
});

const getDashboardClients = (state?: RootState): Client[] => state?.dashboard?.clients || [];

const getStatisticsIgnoredClients = (clients: Client[]): Client[] =>
    clients.filter((client) => client.ignore_statistics);

const loadDashboardClients = async (dispatch: any, getState?: any): Promise<Client[]> => {
    const stateClients = getDashboardClients(getState?.());

    if (stateClients.length > 0 || !getState) {
        return stateClients;
    }

    dispatch(getClientsRequest());

    try {
        const data = await apiClient.getClients();
        const sortedClients = data.clients ? sortClients(data.clients) : [];
        const sortedAutoClients = data.auto_clients ? sortClients(data.auto_clients) : [];

        dispatch(
            getClientsSuccess({
                clients: sortedClients,
                autoClients: sortedAutoClients,
                supportedTags: data.supported_tags || [],
            }),
        );

        return sortedClients;
    } catch (error) {
        dispatch(getClientsFailure());
        throw error;
    }
};

const isIgnoredClientLog = (log: AnalyticsLog, ignoredClients: Client[]): boolean =>
    ignoredClients.some((client) => {
        const { ips, cidrs, clientIds } = separateIpsAndCidrs(client.ids || []);
        const logIdentifiers = [log.client, log.client_id].filter(Boolean) as string[];

        return logIdentifiers.some((identifier) => {
            if (ips.includes(identifier) || clientIds.includes(identifier)) {
                return true;
            }

            return (
                findAddressType(identifier) === ADDRESS_TYPES.IP &&
                cidrs.some((cidr: string) => isIpInCidr(identifier, cidr))
            );
        });
    });

const filterStatisticsIgnoredLogs = (logs: AnalyticsLog[], ignoredClients: Client[]): AnalyticsLog[] => {
    if (ignoredClients.length === 0) {
        return logs;
    }

    return logs.filter((log) => !isIgnoredClientLog(log, ignoredClients));
};

const fetchLogsForTimeRange = async (
    timeRange: AnalyticsTimeRange,
    ignoredClients: Client[],
): Promise<AnalyticsLog[]> => {
    const rangeStart = Date.now() - TIME_RANGE_DAYS[timeRange] * DAY;

    const fetchPage = async (
        olderThan = '',
        seenCursors = new Set<string>(),
    ): Promise<AnalyticsLog[]> => {
        const raw = await apiClient.getQueryLog(buildQueryLogParams(olderThan));
        const normalizedLogs = normalizeLogs(raw.data || []) as AnalyticsLog[];
        const logs = filterStatisticsIgnoredLogs(normalizedLogs, ignoredClients);

        const logsInRange = logs.filter((log) => {
            const timestamp = getLogTimestamp(log);
            return timestamp !== null && timestamp >= rangeStart;
        });

        const timestamps = normalizedLogs
            .map(getLogTimestamp)
            .filter((timestamp): timestamp is number => timestamp !== null);
        const reachedRangeStart = timestamps.length === 0 || timestamps.some((timestamp) => timestamp < rangeStart);
        const nextCursor = raw.oldest;

        if (!nextCursor || reachedRangeStart || seenCursors.has(nextCursor)) {
            return logsInRange;
        }

        seenCursors.add(nextCursor);
        const olderLogs = await fetchPage(nextCursor, seenCursors);
        return [...logsInRange, ...olderLogs];
    };

    return fetchPage();
};

export const getAnalytics = (timeRange: AnalyticsTimeRange = 'day') => async (dispatch: any, getState?: any) => {
    dispatch(getAnalyticsRequest());
    try {
        const clients = await loadDashboardClients(dispatch, getState);
        const ignoredClients = getStatisticsIgnoredClients(clients);
        const logs = await fetchLogsForTimeRange(timeRange, ignoredClients);
        const aggregated = aggregateAll(logs);
        dispatch(getAnalyticsSuccess({ ...aggregated, timeRange, lastUpdated: Date.now() }));
    } catch (error) {
        dispatch(addErrorToast({ error }));
        dispatch(getAnalyticsFailure());
    }
};
