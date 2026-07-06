import { connect } from 'react-redux';

import Analytics from '../components/Analytics';
import { getAnalytics, setAnalyticsTimeRange } from '../actions/analytics';
import { RootState } from '../initialState';

const mapStateToProps = (state: RootState) => ({
    analytics: state.analytics,
});

type DispatchProps = {
    getAnalytics: (...args: unknown[]) => unknown;
    setAnalyticsTimeRange: (...args: unknown[]) => unknown;
};

const mapDispatchToProps: DispatchProps = {
    getAnalytics,
    setAnalyticsTimeRange,
};

export default connect(mapStateToProps, mapDispatchToProps)(Analytics);
