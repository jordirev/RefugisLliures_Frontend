import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { Body, Column, Field, Footer, Header, Screen, SubmitButton, SubmitError, Text, spacing, useSnackbar } from '../../../design-system';
import { useAuth } from '../../../contexts/AuthContext';
import { sessionRepository } from '../../../repositories';
import { useTranslation } from '../../../hooks/useTranslation';
import { authErrorText } from '../../../utils/authErrors';
import { PasswordRules } from '../../shared/PasswordRules';
import { newPasswordError } from '../../shared/validation';
import { isWrongPassword } from '../wrongPassword';

/** Qui només entra amb Google encara no en té cap: en crea una, i ho confirma tornant a entrar amb Google. */
function CreatePassword() {
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const { show } = useSnackbar();
  const { firebaseUser } = useAuth();
  const [next, setNext] = useState('');
  const [error, setError] = useState<string | null>(null);
  const validate = () => {
    const found = newPasswordError(next, t);
    setError(found);
    return !found;
  };
  return (
    <Screen testID="create-password">
      <Header title={t('newPass.title')} />
      <Body aboveFooter padding={styles.body}>
        <Text>{t('newPass.text', { email: firebaseUser?.email ?? '' })}</Text>
        <Column gap={spacing.s12}>
          <Field testID="new-password" label={t('changePass.new')} password value={next} onChangeText={setNext} error={error} autoComplete="new-password" />
          <PasswordRules password={next} />
        </Column>
        <SubmitError />
      </Body>
      <Footer vertical note={t('newPass.google')}>
        <SubmitButton testID="create-password-submit" label={t('newPass.title')} validate={validate} action={() => sessionRepository.createPassword(next)} errorText={authErrorText(t)} onDone={() => { show(t('newPass.saved')); navigation.goBack(); }} />
      </Footer>
    </Screen>
  );
}

function ChangePassword() {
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

export function ChangePasswordScreen() {
  // Es mira un sol cop: en desar-ne una de nova, la pantalla no ha de canviar mentre es tanca
  const [hasPassword] = useState(() => sessionRepository.usesPassword());
  return hasPassword ? <ChangePassword /> : <CreatePassword />;
}

const styles = StyleSheet.create({ body: { paddingTop: spacing.s14 } });
