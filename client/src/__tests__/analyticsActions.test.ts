import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import apiClient from '../api/Api';
import { getAnalytics, getAnalyticsSuccess } from '../actions/analytics';
import { FILTERED_STATUS } from '../helpers/constants';

vi.mock('../api/Api', () => ({
    default: {
        getClients: vi.fn(),
        getQueryLog: vi.fn(),
    },
}));

type RawLogParams = {
    time: string;
    domain: string;
    client?: string;
    client_id?: string;
};

const makeRawLog = ({ time, domain, client = '192.0.2.1', client_id = '' }: RawLogParams) => ({
    answer: [],
    answer_dnssec: false,
    cached: false,
    client,
    client_id,
    client_info: null,
    client_proto: 'udp',
    ecs: '',
    elapsedMs: 10,
    filterId: 0,
    original_answer: [],
    question: {
        name: domain,
        unicode_name: domain,
        type: 'A',
    },
    reason: FILTERED_STATUS.NOT_FILTERED_NOT_FOUND,
    rule: '',
    rules: [],
    service_name: '',
    status: FILTERED_STATUS.NOT_FILTERED_NOT_FOUND,
    time,
    upstream: 'https://dns.example/dns-query',
});

describe('getAnalytics', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2024-01-08T00:00:00Z'));
        vi.mocked(apiClient.getClients).mockReset();
        vi.mocked(apiClient.getQueryLog).mockReset();
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    it('paginates query logs and aggregates only records inside the selected time range', async () => {
        vi.mocked(apiClient.getQueryLog)
            .mockResolvedValueOnce({
                data: [
                    makeRawLog({ time: '2024-01-07T12:00:00Z', domain: 'inside-a.example' }),
                    makeRawLog({ time: '2024-01-03T08:00:00Z', domain: 'inside-b.example' }),
                ],
                oldest: 'cursor-1',
            })
            .mockResolvedValueOnce({
                data: [
                    makeRawLog({ time: '2024-01-02T08:00:00Z', domain: 'inside-c.example' }),
                    makeRawLog({ time: '2023-12-31T23:59:59Z', domain: 'outside.example' }),
                ],
                oldest: 'cursor-2',
            });

        const dispatch = vi.fn();

        await getAnalytics('week')(dispatch);

        expect(apiClient.getQueryLog).toHaveBeenCalledTimes(2);
        expect(apiClient.getQueryLog).toHaveBeenNthCalledWith(1, {
            search: '',
            response_status: 'all',
        });
        expect(apiClient.getQueryLog).toHaveBeenNthCalledWith(2, {
            search: '',
            response_status: 'all',
            older_than: 'cursor-1',
        });

        const successAction = dispatch.mock.calls
            .map(([action]) => action)
            .find((action) => action.type === getAnalyticsSuccess.toString());

        expect(successAction?.payload.timeRange).toBe('week');
        expect(successAction?.payload.visitedSites.map((site: { domain: string }) => site.domain).sort()).toEqual([
            'inside-a.example',
            'inside-b.example',
            'inside-c.example',
        ]);
        const totalQueries = successAction?.payload.queryTrend.reduce(
            (sum: number, point: { value: number }) => sum + point.value,
            0,
        );
        expect(totalQueries).toBe(3);
    });

    it('excludes query-log rows for clients that opt out of statistics', async () => {
        vi.mocked(apiClient.getQueryLog).mockResolvedValueOnce({
            data: [
                makeRawLog({
                    time: '2024-01-07T12:00:00Z',
                    domain: 'private-ip.example',
                    client: '192.0.2.9',
                }),
                makeRawLog({
                    time: '2024-01-07T12:05:00Z',
                    domain: 'private-id.example',
                    client: '192.0.2.10',
                    client_id: 'private-client',
                }),
                makeRawLog({
                    time: '2024-01-07T12:10:00Z',
                    domain: 'public.example',
                    client: '198.51.100.8',
                }),
            ],
            oldest: '',
        });

        const dispatch = vi.fn();
        const getState = vi.fn(() => ({
            dashboard: {
                clients: [
                    {
                        ids: ['192.0.2.0/24', 'private-client'],
                        ignore_statistics: true,
                    },
                    {
                        ids: ['198.51.100.8'],
                        ignore_statistics: false,
                    },
                ],
            },
        }));

        await getAnalytics('day')(dispatch, getState);

        const successAction = dispatch.mock.calls
            .map(([action]) => action)
            .find((action) => action.type === getAnalyticsSuccess.toString());

        expect(successAction?.payload.visitedSites.map((site: { domain: string }) => site.domain)).toEqual([
            'public.example',
        ]);
        const totalQueries = successAction?.payload.queryTrend.reduce(
            (sum: number, point: { value: number }) => sum + point.value,
            0,
        );
        expect(totalQueries).toBe(1);
    });

    it('loads clients before filtering query-log rows for clients that opt out of statistics', async () => {
        vi.mocked(apiClient.getClients).mockResolvedValueOnce({
            clients: [
                {
                    ids: ['192.0.2.9'],
                    ignore_statistics: true,
                    name: 'private-client',
                },
            ],
            auto_clients: [],
            supported_tags: [],
        });
        vi.mocked(apiClient.getQueryLog).mockResolvedValueOnce({
            data: [
                makeRawLog({
                    time: '2024-01-07T12:00:00Z',
                    domain: 'private.example',
                    client: '192.0.2.9',
                }),
                makeRawLog({
                    time: '2024-01-07T12:10:00Z',
                    domain: 'public.example',
                    client: '198.51.100.8',
                }),
            ],
            oldest: '',
        });

        const state = {
            dashboard: {
                clients: [],
            },
        };
        const dispatch = vi.fn((action) => {
            if (action.type === 'GET_CLIENTS_SUCCESS') {
                state.dashboard.clients = action.payload.clients;
            }
        });
        const getState = vi.fn(() => state);

        await getAnalytics('day')(dispatch, getState);

        expect(apiClient.getClients).toHaveBeenCalledTimes(1);

        const successAction = dispatch.mock.calls
            .map(([action]) => action)
            .find((action) => action.type === getAnalyticsSuccess.toString());

        expect(successAction?.payload.visitedSites.map((site: { domain: string }) => site.domain)).toEqual([
            'public.example',
        ]);
    });

    it('continues paginating query logs until it reaches the selected time range start', async () => {
        for (let i = 0; i < 51; i += 1) {
            vi.mocked(apiClient.getQueryLog).mockResolvedValueOnce({
                data: [makeRawLog({ time: '2024-01-07T12:00:00Z', domain: `page-${i}.example` })],
                oldest: `cursor-${i}`,
            });
        }
        vi.mocked(apiClient.getQueryLog).mockResolvedValueOnce({
            data: [makeRawLog({ time: '2023-12-01T12:00:00Z', domain: 'outside.example' })],
            oldest: '',
        });

        const dispatch = vi.fn();

        await getAnalytics('month')(dispatch);

        expect(apiClient.getQueryLog).toHaveBeenCalledTimes(52);

        const successAction = dispatch.mock.calls
            .map(([action]) => action)
            .find((action) => action.type === getAnalyticsSuccess.toString());

        const totalQueries = successAction?.payload.queryTrend.reduce(
            (sum: number, point: { value: number }) => sum + point.value,
            0,
        );
        expect(totalQueries).toBe(51);
    });
});
