import React, { useEffect } from 'react';
import ReactModal from 'react-modal';
import { useForm, Controller } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';

import { Input } from '../ui/Controls/Input';
import { validateRequiredValue } from '../../helpers/validators';
import { attemptOperationLockUnlock, closeOperationLockModal } from '../../actions/operationLock';
import { RootState } from '../../initialState';

import '../ui/Modal.css';

ReactModal.setAppElement('#root');

type FormValues = {
    password: string;
};

const UnlockModal = () => {
    const { t } = useTranslation();
    const dispatch = useDispatch();
    const { isModalOpen, processing, error } = useSelector(
        (state: RootState) => state.operationLock!,
    );

    const { handleSubmit, control, reset, setFocus } = useForm<FormValues>({
        mode: 'onBlur',
        defaultValues: { password: '' },
    });

    useEffect(() => {
        if (isModalOpen) {
            reset({ password: '' });
            setFocus('password');
        }
    }, [isModalOpen, reset, setFocus]);

    const onSubmit = ({ password }: FormValues) => {
        dispatch(attemptOperationLockUnlock(password));
        // Do not reset the field here on failure so the user can see the
        // wrong-password error and retype; the modal clears on open.
    };

    const close = () => {
        dispatch(closeOperationLockModal());
    };

    return (
        <ReactModal
            className="Modal__Bootstrap modal-dialog modal-dialog-centered"
            closeTimeoutMS={0}
            isOpen={isModalOpen}
            onRequestClose={close}>
            <div className="modal-content">
                <div className="modal-header">
                    <h4 className="modal-title">{t('operation_lock_unlock_title')}</h4>

                    <button type="button" className="close" onClick={close}>
                        <span className="sr-only">Close</span>
                    </button>
                </div>

                <form className="modal-body" onSubmit={handleSubmit(onSubmit)}>
                    <p className="modal-body__desc mb-3">{t('operation_lock_unlock_desc')}</p>

                    <Controller
                        name="password"
                        control={control}
                        rules={{ validate: validateRequiredValue }}
                        render={({ field, fieldState }) => (
                            <Input
                                {...field}
                                type="password"
                                data-testid="operation_lock_password"
                                label={t('operation_lock_password')}
                                placeholder={t('operation_lock_password_enter')}
                                error={fieldState.error?.message || error}
                                autoComplete="current-password"
                                disabled={processing}
                            />
                        )}
                    />

                    <div className="modal-footer">
                        <button
                            type="button"
                            className="btn btn-secondary btn-standard mr-2"
                            onClick={close}
                            disabled={processing}>
                            {t('cancel_btn')}
                        </button>

                        <button
                            type="submit"
                            className="btn btn-success btn-standard"
                            disabled={processing}>
                            {t('operation_lock_unlock_btn')}
                        </button>
                    </div>
                </form>
            </div>
        </ReactModal>
    );
};

export default UnlockModal;
