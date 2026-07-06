import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { TimeHeatmap } from '../../initialState';

interface HeatmapProps {
    data: TimeHeatmap;
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const HOURS = Array.from({ length: 24 }, (_, h) => h);
const BASE_COLOR = '70, 127, 207';
const FLOOR_OPACITY = 0.05;

const Heatmap = ({ data }: HeatmapProps) => {
    const { t } = useTranslation();

    const { lookup, maxCount } = useMemo(() => {
        const map = new Map<string, number>();
        let max = 0;
        data.forEach((cell) => {
            const key = `${cell.day}-${cell.hour}`;
            map.set(key, cell.count);
            if (cell.count > max) {
                max = cell.count;
            }
        });
        return { lookup: map, maxCount: max };
    }, [data]);

    const opacityFor = (count: number) => {
        if (maxCount <= 0 || count <= 0) return FLOOR_OPACITY;
        return Math.max(FLOOR_OPACITY, count / maxCount);
    };

    const cellColor = (count: number) => `rgba(${BASE_COLOR}, ${opacityFor(count)})`;

    return (
        <div className="heatmap__wrap">
            <div className="heatmap__grid-scroll">
                <div className="heatmap__grid" aria-label={t('analytics_heatmap')}>
                    <div className="heatmap__header heatmap__corner" />
                    {HOURS.map((h) => (
                        <div key={`h-${h}`} className="heatmap__header">
                            {String(h).padStart(2, '0')}
                        </div>
                    ))}
                    {DAYS.map((dayLabel, dayIdx) => (
                        <React.Fragment key={`row-${dayIdx}`}>
                            <div className="heatmap__row-label">{dayLabel}</div>
                            {HOURS.map((h) => {
                                const count = lookup.get(`${dayIdx}-${h}`) ?? 0;
                                return (
                                    <div
                                        key={`c-${dayIdx}-${h}`}
                                        className="heatmap__cell"
                                        style={{ backgroundColor: cellColor(count) }}
                                        title={t('analytics_heatmap_tooltip', {
                                            day: dayLabel,
                                            hour: String(h).padStart(2, '0'),
                                            count,
                                        })}
                                    />
                                );
                            })}
                        </React.Fragment>
                    ))}
                </div>
            </div>
            <div className="heatmap__legend">
                <span className="heatmap__legend-label">0</span>
                <span
                    className="heatmap__legend-bar"
                    style={{
                        background: `linear-gradient(to right, rgba(${BASE_COLOR}, ${FLOOR_OPACITY}), rgba(${BASE_COLOR}, 1))`,
                    }}
                />
                <span className="heatmap__legend-label">{maxCount}</span>
            </div>
        </div>
    );
};

export default Heatmap;
