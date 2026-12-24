import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { Body, Card, EmptyState, Field, Footer, Header, Note, RadioRow, Rows, Screen, Skeleton, SubmitButton, SubmitError, radius, spacing, useSnackbar } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import type { MediaReportAction } from '../../../models';
import { getContentErrorMessage } from '../../../utils/apiErrorMessage';

const ACTIONS: readonly { action: MediaReportAction; key: 'keep' | 'remove' | 'strike' }[] = [
  { action: 'dismiss', key: 'keep' },
  { action: 'remove', key: 'remove' },
  { action: 'remove_and_strike', key: 'strike' },
];
const STATEMENT_MAX = 1000;
const ERROR_KEYS = { already_resolved: 'moderate.gone', not_found: 'moderate.gone', media_review_pending: 'moderate.photoFirst' };

/** Un cop resolta, la denúncia desapareix de la llista mentre la pantalla encara s'està tancant: es recorda l'última. */
export function useLastSeen<T>(current: T | undefined): T | undefined {
  const [last, setLast] = useState(current);
  if (current && current !== last) setLast(current);
  return current ?? last;
}

/** Decidir què es fa amb una cosa denunciada i explicar-ne el motiu. `about` tria si els textos parlen d'una foto o d'un text. */
export function DecisionForm({ about, subtitle, children, consequence, onResolve }: {
  about: 'photo' | 'text'; subtitle?: string; children: React.ReactNode; consequence?: string; onResolve: (action: MediaReportAction, statement: string) => Promise<unknown>;
}) {
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const { show } = useSnackbar();
  const [action, setAction] = useState<MediaReportAction>('remove');
  const [statement, setStatement] = useState('');
  const [error, setError] = useState<string | null>(null);
  const keeps = action === 'dismiss';
  const validate = () => {
    const next = statement.trim() ? null : t('moderate.sayRequired');
    setError(next);
    return !next;
  };
  return (
    <Screen testID="review-report">
      <Header title={t(`moderate.${about}.review`)} subtitle={subtitle} />
      <Body aboveFooter gap={spacing.s16} padding={styles.body}>
        {children}
        <Card><Rows>{ACTIONS.map((option) => <RadioRow key={option.key} testID={`action-${option.key}`} title={t(`moderate.${about}.${option.key}`)} subtitle={t(`moderate.${option.key}Text`)} selected={action === option.action} onPress={() => setAction(option.action)} />)}</Rows></Card>
        {consequence && !keeps ? <Note kind="warning" text={consequence} /> : null}
        <Field testID="statement" label={t(keeps ? `moderate.${about}.sayKeep` : 'moderate.say')} area={60} maxLength={STATEMENT_MAX} value={statement} onChangeText={setStatement} error={error} />
        <SubmitError />
      </Body>
      <Footer vertical>
        <SubmitButton
          testID="resolve-report"
          kind={keeps ? 'primary' : 'danger'}
          label={t(keeps ? `moderate.${about}.submitKeep` : `moderate.${about}.submitRemove`)}
          validate={validate}
          action={() => onResolve(action, statement.trim())}
          errorText={(failure) => getContentErrorMessage(failure, t, 'ds.submitFailed', ERROR_KEYS).message}
          onDone={() => { show(t(keeps ? `moderate.${about}.kept` : `moderate.${about}.removed`)); navigation.goBack(); }}
        />
      </Footer>
    </Screen>
  );
}

/** Mentre es carrega, o si algú altre ja l'ha resolta. */
export function MissingReport({ about, isLoading }: { about: 'photo' | 'text'; isLoading: boolean }) {
  const { t } = useTranslation();
  return (
    <Screen>
      <Header title={t(`moderate.${about}.review`)} />
      {isLoading ? <Body><Skeleton width="100%" height={230} rounded={radius.card} /></Body> : <EmptyState icon={{ name: 'flag', tone: 'accent' }} title={t('moderate.gone')} text="" />}
    </Screen>
  );
}

const styles = StyleSheet.create({ body: { paddingTop: spacing.s14, paddingBottom: spacing.s8 } });
