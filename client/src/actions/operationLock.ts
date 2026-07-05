import { createAction } from 'redux-actions';

import i18next from 'i18next';

import {
    hashPassword,
    verifyPassword,
    loadStoredState,
    saveStoredState,
    clearStoredState,
    OPERATION_LOCK_TTL_MS,
} from '../helpers/operationLock';
import { addErrorToast, addSuccessToast } from './toasts';

// --- Pure redux actions (sync state transitions) ---

export const setOperationLockEnabled = createAction('OPERATION_LOCK_SET_ENABLED');
export const setOperationLockPasswordHash = createAction('OPERATION_LOCK_SET_PASSWORD_HASH');
export const setOperationLockUnlocked = createAction('OPERATION_LOCK_SET_UNLOCKED');
export const setOperationLockProcessing = createAction('OPERATION_LOCK_SET_PROCESSING');
export const openOperationLockModal = createAction('OPERATION_LOCK_OPEN_MODAL');
export const closeOperationLockModal = createAction('OPERATION_LOCK_CLOSE_MODAL');
export const setOperationLockError = createAction('OPERATION_LOCK_SET_ERROR');

/**
 * Enable the operation lock with a new password. Hashes the password and
 * persists state to localStorage. Called from the Settings page.
 */
export const enableOperationLock = (password: string) => async (dispatch: any) => {
    dispatch(setOperationLockProcessing({ processing: true }));
    try {
        const passwordHash = await hashPassword(password);
        const stored = { enabled: true, passwordHash };
        saveStoredState(stored);
        dispatch(setOperationLockEnabled({ enabled: true }));
        dispatch(setOperationLockPasswordHash({ passwordHash }));
        dispatch(setOperationLockUnlocked({ unlockedUntil: 0 }));
        dispatch(addSuccessToast('operation_lock_enabled_toast'));
    } catch (error) {
        dispatch(addErrorToast({ error: i18next.t('operation_lock_crypto_unavailable') }));
    } finally {
        dispatch(setOperationLockProcessing({ processing: false }));
    }
};

/**
 * Change the operation password. Requires the current password to be verified
 * first by the caller.
 */
export const changeOperationLockPassword = (newPassword: string) => async (dispatch: any) => {
    dispatch(setOperationLockProcessing({ processing: true }));
    try {
        const passwordHash = await hashPassword(newPassword);
        const stored = { enabled: true, passwordHash };
        saveStoredState(stored);
        dispatch(setOperationLockPasswordHash({ passwordHash }));
        dispatch(addSuccessToast('operation_lock_password_changed_toast'));
    } catch (error) {
        dispatch(addErrorToast({ error: i18next.t('operation_lock_crypto_unavailable') }));
    } finally {
        dispatch(setOperationLockProcessing({ processing: false }));
    }
};

/**
 * Disable the operation lock entirely. Requires the current password to be
 * verified first by the caller.
 */
export const disableOperationLock = () => (dispatch: any) => {
    clearStoredState();
    dispatch(setOperationLockEnabled({ enabled: false }));
    dispatch(setOperationLockPasswordHash({ passwordHash: null }));
    dispatch(setOperationLockUnlocked({ unlockedUntil: 0 }));
    dispatch(closeOperationLockModal());
    dispatch(addSuccessToast('operation_lock_disabled_toast'));
};

/**
 * Verify a password against the stored hash. On success, marks the lock as
 * unlocked for OPERATION_LOCK_TTL_MS and closes the modal. On failure, sets an
 * error message so the modal can display it.
 */
export const attemptOperationLockUnlock = (password: string) => async (dispatch: any, getState: any) => {
    const { passwordHash } = getState().operationLock;
    if (!passwordHash) {
        dispatch(closeOperationLockModal());
        return;
    }
    dispatch(setOperationLockProcessing({ processing: true }));
    dispatch(setOperationLockError({ error: '' }));
    try {
        const ok = await verifyPassword(password, passwordHash);
        if (ok) {
            dispatch(setOperationLockUnlocked({ unlockedUntil: Date.now() + OPERATION_LOCK_TTL_MS }));
            dispatch(closeOperationLockModal());
        } else {
            dispatch(setOperationLockError({ error: i18next.t('operation_lock_wrong_password') }));
        }
    } catch (error) {
        dispatch(setOperationLockError({ error: i18next.t('operation_lock_crypto_unavailable') }));
    } finally {
        dispatch(setOperationLockProcessing({ processing: false }));
    }
};

/**
 * Hydrate the operation-lock state from localStorage on app start.
 */
export const initOperationLock = () => (dispatch: any) => {
    const stored = loadStoredState();
    if (stored) {
        dispatch(setOperationLockEnabled({ enabled: stored.enabled }));
        dispatch(setOperationLockPasswordHash({ passwordHash: stored.passwordHash }));
    }
};

/**
 * Pre-action gate. Returns true if the caller may proceed with the protected
 * write operation (lock disabled, or already unlocked within TTL). Otherwise
 * opens the unlock modal and returns false; the caller should bail out and the
 * user must re-trigger the action after entering the password.
 */
export const requireOperationLock = () => (dispatch: any, getState: any): boolean => {
    const { enabled, passwordHash, unlockedUntil } = getState().operationLock;
    if (!enabled || !passwordHash) {
        return true;
    }
    if (unlockedUntil && unlockedUntil > Date.now()) {
        return true;
    }
    dispatch(openOperationLockModal());
    return false;
};
