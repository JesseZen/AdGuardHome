import { connect } from 'react-redux';
import { setRules, getFilteringStatus, handleRulesChange, checkHost } from '../actions/filtering';
import { requireOperationLock } from '../actions/operationLock';

import CustomRules from '../components/Filters/CustomRules';
import { RootState } from '../initialState';

const mapStateToProps = (state: RootState) => {
    const { filtering } = state;
    const props = { filtering };
    return props;
};

type DispatchProps = {
    setRules: (...args: unknown[]) => unknown;
    getFilteringStatus: (...args: unknown[]) => unknown;
    handleRulesChange: (...args: unknown[]) => unknown;
    checkHost: (dispatch: any) => void;
    requireOperationLock: (...args: unknown[]) => unknown;
}

const mapDispatchToProps: DispatchProps = {
    setRules,
    getFilteringStatus,
    handleRulesChange,
    checkHost,
    requireOperationLock,
};

export default connect(mapStateToProps, mapDispatchToProps)(CustomRules);
