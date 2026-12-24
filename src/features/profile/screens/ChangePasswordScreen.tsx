import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { Body, Column, Field, Footer, Header, Screen, SubmitButton, SubmitError, spacing, useSnackbar } from '../../../design-system';
import { useAuth } from '../../../contexts/AuthContext';
import { useTranslation } from '../../../hooks/useTranslation';
import { authErrorText } from '../../../utils/authErrors';
import { PasswordRules } from '../../shared/PasswordRules';
import { newPasswordError } from '../../shared/validation';
import { isWrongPassword } from '../wrongPassword';

export function ChangePasswordScreen() {
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const { show } = useSnackbar();
  const { changePassword } = useAuth();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [errors, setErrors] = useState<{ current?: string | null; next?: string | null }>({});
  const validate = () => {
    const found = { current: current ? null : t('changeMail.passwordRequired'), next: newPasswordError(next, t) ?? (next === current ? t('changePass.same') : null) };
    setErrors(found);
    return !found.current && !found.next;
  };
  return (
    <Screen testID="change-password">
      <Header title={t('changePass.title')} />
      <Body aboveFooter padding={styles.body}>
        <Field testID="current-password" label={t('changePass.current')} password value={current} onChangeText={setCurrent} error={errors.current} autoComplete="current-password" />
        <Column gap={spacing.s12}>
          <Field testID="new-password" label={t('changePass.new')} password value={next} onChangeText={setNext} error={errors.next} autoComplete="new-password" />
          <PasswordRules password={next} />
        </Column>
        <SubmitError />
      </Body>
      <Footer vertical>
        <SubmitButton
          testID="change-password-submit"
          label={t('changePass.submit')}
          validate={validate}
          action={() => changePassword(current, next)}
          errorText={(error) => {
            if (!isWrongPassword(error)) return authErrorText(t)(error);
            setErrors({ current: t('changeMail.wrongPassword') });
            return null;
          }}
          onDone={() => { show(t('changePass.saved')); navigation.goBack(); }}
        />
      </Footer>
    </Screen>
  );
}

const styles = StyleSheet.create({ body: { paddingTop: spacing.s14 } });
