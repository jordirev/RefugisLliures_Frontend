import React from 'react';
import { StyleSheet } from 'react-native';
import { IconButton, shadows, themed, useColors, useSnackbar, useThemed } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import { serverStatus } from '../../../services/serverStatus';
import { useExplorer } from '../ExplorerContext';

/** Els refugis no han arribat: es tornen a demanar. Mentre es carreguen no hi és, i si és el servidor o la connexió ja ho diu la franja de dalt. */
export function RetryButton() {
  const colors = useColors();
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const { show } = useSnackbar();
  const { isError, retry } = useExplorer();
  if (!isError) return null;
  const again = async () => {
    const { isError: hasFailed } = await retry();
    if (hasFailed && !(await serverStatus.isUnreachable())) show(t('state.errorRefuges'), undefined, 'warning');
  };
  return <IconButton testID="error-retry" icon="refresh" size={48} color={colors.textOnBrand} label={`${t('state.errorRefuges')}. ${t('ds.retry')}`} onPress={() => void again()} style={styles.button} />;
}

const sheet = themed((colors) => StyleSheet.create({
  button: { backgroundColor: colors.brandDark, boxShadow: shadows.high },
}));
