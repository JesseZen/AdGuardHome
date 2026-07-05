import React, { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector, useStore } from 'react-redux';

import Card from '../ui/Card';
import { Input } from '../ui/Controls/Input';
import { Checkbox } from '../ui/Controls/Checkbox';
import { validatePasswordLength, validateRequiredValue } from '../../helpers/validators';
import { addErrorToast } from '../../actions/toasts';
import {
    enableOperationLock,
    changeOperationLockPassword,
    disableOperationLock,
} from '../../actions/operationLock';
import { isCryptoAvailable, verifyPassword } from '../../helpers/operationLock';
import { RootState } from '../../initialState';

type EnableValues = { password: string; confirm_password: string };
type ChangeValues = { current_password: string; password: string; confirm_password: string };
type DisableValues = { current_password: string };

type Mode = 'view' | 'enable' | 'change' | 'disable';

const SettingsForm = () => {
    const { t } = useTranslation();
    const dispatch = useDispatch();
    const store = useStore<RootState>();
    const { enabled, processing } = useSelector((state: RootState) => state.operationLock!);
    const [mode, setMode] = useState<Mode>('enable');

    // Sync mode with the actual enabled state once it is hydrated from
    // localStorage by initOperationLock on app start.
    useEffect(() => {
        setMode((prev) => {
            if (enabled && (prev === 'enable' || prev === 'disable')) {
                return 'view';
            }
            if (!enabled && prev === 'view') {
                return 'enable';
            }
            return prev;
        });
    }, [enabled]);

    const enableForm = useForm<EnableValues>({
        mode: 'onBlur',
        defaultValues: { password: '', confirm_password: '' },
    });
    const changeForm = useForm<ChangeValues>({
        mode: 'onBlur',
        defaultValues: { current_password: '', password: '', confirm_password: '' },
    });
    const disableForm = useForm<DisableValues>({
        mode: 'onBlur',
        defaultValues: { current_password: '' },
    });

    // Read the current hash from store. Re-read on each submit so we always
    // compare against the freshest value (e.g. after a change).
    const getCurrentHash = (): string => store.getState().operationLock?.passwordHash ?? '';

    // If the user toggles the master checkbox, we mirror it into the enable flow.
    const onToggleEnabled = (checked: boolean) => {
        if (checked) {
            setMode('enable');
        } else {
            setMode('disable');
        }
    };

    const guardCrypto = (): boolean => {
        if (!isCryptoAvailable()) {
            dispatch(addErrorToast({ error: t('operation_lock_crypto_unavailable') }));
            return false;
        }
        return true;
    };

    const onEnable = ({ password, confirm_password }: EnableValues) => {
        if (!guardCrypto()) return;
        if (password !== confirm_password) {
            enableForm.setError('confirm_password', { message: t('form_error_password') });
            return;
        }
        dispatch(enableOperationLock(password) as any);
        enableForm.reset();
        setMode('view');
    };

    const onChangePassword = async ({ current_password, password, confirm_password }: ChangeValues) => {
        if (!guardCrypto()) return;
        // Verify current password locally before dispatching the change.
        const ok = await verifyPassword(current_password, getCurrentHash());
        if (!ok) {
            changeForm.setError('current_password', { message: t('operation_lock_wrong_password') });
            return;
        }
        if (password !== confirm_password) {
            changeForm.setError('confirm_password', { message: t('form_error_password') });
            return;
        }
        dispatch(changeOperationLockPassword(password) as any);
        changeForm.reset();
        setMode('view');
    };

    const onDisable = async ({ current_password }: DisableValues) => {
        if (!guardCrypto()) return;
        const ok = await verifyPassword(current_password, getCurrentHash());
        if (!ok) {
            disableForm.setError('current_password', { message: t('operation_lock_wrong_password') });
            return;
        }
        dispatch(disableOperationLock() as any);
        disableForm.reset();
        setMode('enable');
    };

    return (
        <Card title={t('operation_lock_title')} subtitle={t('operation_lock_desc')} bodyType="card-body box-body--settings">
            <div className="form">
                <div className="form__group form__group--checkbox">
                    <Checkbox
                        data-testid="operation_lock_enabled"
                        value={enabled}
                        title={t('operation_lock_enabled')}
                        subtitle={t('operation_lock_enabled_hint')}
                        onChange={onToggleEnabled}
                    />
                </div>

                {mode === 'enable' && (
                    <form onSubmit={enableForm.handleSubmit(onEnable)}>
                        <div className="form-group">
                            <Controller
                                name="password"
                                control={enableForm.control}
                                rules={{
                                    validate: {
                                        required: validateRequiredValue,
                                        length: validatePasswordLength,
                                    },
                                }}
                                render={({ field, fieldState }) => (
                                    <Input
                                        {...field}
                                        type="password"
                                        data-testid="operation_lock_set_password"
                                        label={t('operation_lock_password')}
                                        placeholder={t('operation_lock_password_enter')}
                                        error={fieldState.error?.message}
                                        autoComplete="new-password"
                                    />
                                )}
                            />
                        </div>

                        <div className="form-group">
                            <Controller
                                name="confirm_password"
                                control={enableForm.control}
                                rules={{ validate: validateRequiredValue }}
                                render={({ field, fieldState }) => (
                                    <Input
                                        {...field}
                                        type="password"
                                        data-testid="operation_lock_set_confirm"
                                        label={t('operation_lock_confirm_password')}
                                        placeholder={t('operation_lock_confirm_password')}
                                        error={fieldState.error?.message}
                                        autoComplete="new-password"
                                    />
                                )}
                            />
                        </div>

                        <button
                            type="submit"
                            className="btn btn-success btn-standard"
                            disabled={processing}>
                            {t('save_btn')}
                        </button>
                    </form>
                )}

                {mode === 'view' && enabled && (
                    <div className="form__group">
                        <button
                            type="button"
                            className="btn btn-primary btn-standard mr-2"
                            onClick={() => setMode('change')}>
                            {t('operation_lock_change_password')}
                        </button>
                    </div>
                )}

                {mode === 'change' && (
                    <form onSubmit={changeForm.handleSubmit(onChangePassword)}>
                        <div className="form-group">
                            <Controller
                                name="current_password"
                                control={changeForm.control}
                                rules={{ validate: validateRequiredValue }}
                                render={({ field, fieldState }) => (
                                    <Input
                                        {...field}
                                        type="password"
                                        data-testid="operation_lock_change_current"
                                        label={t('operation_lock_current_password')}
                                        placeholder={t('operation_lock_password_enter')}
                                        error={fieldState.error?.message}
                                        autoComplete="current-password"
                                    />
                                )}
                            />
                        </div>

                        <div className="form-group">
                            <Controller
                                name="password"
                                control={changeForm.control}
                                rules={{
                                    validate: {
                                        required: validateRequiredValue,
                                        length: validatePasswordLength,
                                    },
                                }}
                                render={({ field, fieldState }) => (
                                    <Input
                                        {...field}
                                        type="password"
                                        data-testid="operation_lock_change_new"
                                        label={t('operation_lock_new_password')}
                                        placeholder={t('operation_lock_password_enter')}
                                        error={fieldState.error?.message}
                                        autoComplete="new-password"
                                    />
                                )}
                            />
                        </div>

                        <div className="form-group">
                            <Controller
                                name="confirm_password"
                                control={changeForm.control}
                                rules={{ validate: validateRequiredValue }}
                                render={({ field, fieldState }) => (
                                    <Input
                                        {...field}
                                        type="password"
                                        data-testid="operation_lock_change_confirm"
                                        label={t('operation_lock_confirm_password')}
                                        placeholder={t('operation_lock_confirm_password')}
                                        error={fieldState.error?.message}
                                        autoComplete="new-password"
                                    />
                                )}
                            />
                        </div>

                        <button type="submit" className="btn btn-success btn-standard mr-2" disabled={processing}>
                            {t('save_btn')}
                        </button>
                        <button type="button" className="btn btn-secondary btn-standard" onClick={() => setMode('view')}>
                            {t('cancel_btn')}
                        </button>
                    </form>
                )}

                {mode === 'disable' && (
                    <form onSubmit={disableForm.handleSubmit(onDisable)}>
                        <div className="form-group">
                            <Controller
                                name="current_password"
                                control={disableForm.control}
                                rules={{ validate: validateRequiredValue }}
                                render={({ field, fieldState }) => (
                                    <Input
                                        {...field}
                                        type="password"
                                        data-testid="operation_lock_disable_current"
                                        label={t('operation_lock_current_password')}
                                        placeholder={t('operation_lock_password_enter')}
                                        error={fieldState.error?.message}
                                        autoComplete="current-password"
                                    />
                                )}
                            />
                        </div>

                        <button type="submit" className="btn btn-danger btn-standard mr-2" disabled={processing}>
                            {t('operation_lock_disable')}
                        </button>
                        <button
                            type="button"
                            className="btn btn-secondary btn-standard"
                            onClick={() => setMode(enabled ? 'view' : 'enable')}>
                            {t('cancel_btn')}
                        </button>
                    </form>
                )}
            </div>
        </Card>
    );
};

export default SettingsForm;
