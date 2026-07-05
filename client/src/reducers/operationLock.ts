import { handleActions } from 'redux-actions';

import * as actions from '../actions/operationLock';

const operationLock = handleActions(
    {
        [actions.setOperationLockEnabled.toString()]: (state: any, { payload }: any) => ({
            ...state,
            enabled: payload.enabled,
        }),

        [actions.setOperationLockPasswordHash.toString()]: (state: any, { payload }: any) => ({
            ...state,
            passwordHash: payload.passwordHash,
        }),

        [actions.setOperationLockUnlocked.toString()]: (state: any, { payload }: any) => ({
            ...state,
            unlockedUntil: payload.unlockedUntil,
        }),

        [actions.setOperationLockProcessing.toString()]: (state: any, { payload }: any) => ({
            ...state,
            processing: payload.processing,
        }),

        [actions.setOperationLockError.toString()]: (state: any, { payload }: any) => ({
            ...state,
            error: payload.error,
        }),

        [actions.openOperationLockModal.toString()]: (state: any) => ({
            ...state,
            isModalOpen: true,
            error: '',
        }),

        [actions.closeOperationLockModal.toString()]: (state: any) => ({
            ...state,
            isModalOpen: false,
            error: '',
        }),
    },
    {
        enabled: false,
        passwordHash: null as string | null,
        unlockedUntil: 0,
        isModalOpen: false,
        processing: false,
        error: '',
    },
);

export default operationLock;
