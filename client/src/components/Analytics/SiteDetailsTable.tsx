import React from 'react';
import { useTranslation } from 'react-i18next';

import Card from '../ui/Card';
import { SiteDetail } from '../../initialState';

interface SiteDetailsTableProps {
    details: SiteDetail[];
}

type SortKey = 'domain' | 'count' | 'avgElapsedMs' | 'firstSeen' | 'lastSeen' | 'category';
type SortDir = 'asc' | 'desc';
interface SortState {
    key: SortKey;
    dir: SortDir;
}

const DEFAULT_DIR: Record<SortKey, SortDir> = {
    domain: 'asc',
    count: 'desc',
    avgElapsedMs: 'desc',
    firstSeen: 'asc',
    lastSeen: 'asc',
    category: 'asc',
};

const formatActiveHours = (hours: number[]) => hours
    .slice()
    .sort((a, b) => a - b)
    .map((h) => `${String(h).padStart(2, '0')}:00`)
    .join(', ');

const SiteDetailsTable = ({ details }: SiteDetailsTableProps) => {
    const { t } = useTranslation();
    const [search, setSearch] = React.useState('');
    const [sort, setSort] = React.useState<SortState>({ key: 'count', dir: 'desc' });

    const isEmpty = details.length === 0;

    const handleSort = (key: SortKey) => {
        setSort((prev) => {
            if (prev.key === key) {
                return { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' };
            }
            return { key, dir: DEFAULT_DIR[key] };
        });
    };

    const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setSearch(e.target.value);
    };

    const filtered = React.useMemo(() => {
        const term = search.trim().toLowerCase();
        if (!term) return details;
        return details.filter((d) => d.domain.toLowerCase().includes(term));
    }, [details, search]);

    const sorted = React.useMemo(() => {
        const { key, dir } = sort;
        const factor = dir === 'asc' ? 1 : -1;
        return [...filtered].sort((a, b) => {
            const av = a[key];
            const bv = b[key];
            if (typeof av === 'number' && typeof bv === 'number') {
                return (av - bv) * factor;
            }
            return String(av).localeCompare(String(bv)) * factor;
        });
    }, [filtered, sort]);

    const renderSortIndicator = (key: SortKey) => {
        if (sort.key !== key) return null;
        return sort.dir === 'asc' ? ' ▲' : ' ▼';
    };

    const renderSortableHeader = (label: string, key: SortKey) => (
        <th
            className="analytics__th-sortable"
            onClick={() => handleSort(key)}
            title={label}>
            {label}
            {renderSortIndicator(key)}
        </th>
    );

    return (
        <Card
            title={t('analytics_module_site_details')}
            subtitle={t('analytics_dns_proxy_hint')}
            type="card--fill">
            {isEmpty ? (
                <div className="analytics__empty">{t('analytics_empty')}</div>
            ) : (
                <div className="analytics__module-inner">
                    <input
                        type="text"
                        className="form-control analytics__search"
                        placeholder={t('analytics_search_placeholder')}
                        value={search}
                        onChange={handleSearchChange}
                    />
                    {sorted.length === 0 ? (
                        <div className="analytics__empty">{t('analytics_empty')}</div>
                    ) : (
                        <div className="analytics__table-wrap">
                            <table className="table table-sm table-striped">
                                <thead>
                                    <tr>
                                        {renderSortableHeader(t('analytics_col_domain'), 'domain')}
                                        {renderSortableHeader(t('analytics_col_count'), 'count')}
                                        {renderSortableHeader(t('analytics_col_avg_elapsed'), 'avgElapsedMs')}
                                        {renderSortableHeader(t('analytics_col_first_seen'), 'firstSeen')}
                                        {renderSortableHeader(t('analytics_col_last_seen'), 'lastSeen')}
                                        <th>{t('analytics_col_active_hours')}</th>
                                        {renderSortableHeader(t('analytics_col_category'), 'category')}
                                    </tr>
                                </thead>
                                <tbody>
                                    {sorted.map((detail, idx) => (
                                        <tr key={`${detail.domain}-${idx}`}>
                                            <td className="analytics__cell-domain" title={detail.domain}>
                                                {detail.domain}
                                            </td>
                                            <td>{detail.count}</td>
                                            <td>{`${Math.round(detail.avgElapsedMs)} ms`}</td>
                                            <td className="analytics__cell-time">
                                                {new Date(detail.firstSeen).toLocaleString()}
                                            </td>
                                            <td className="analytics__cell-time">
                                                {new Date(detail.lastSeen).toLocaleString()}
                                            </td>
                                            <td>{formatActiveHours(detail.activeHours)}</td>
                                            <td>{detail.category || '—'}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}
        </Card>
    );
};

export default SiteDetailsTable;
