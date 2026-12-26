import { useCallback } from 'react';
import { useQueryClient, type QueryKey } from '@tanstack/react-query';
import { useSnackbar } from '../../design-system';
import { useTranslation } from '../../hooks/useTranslation';

/**
 * Per estirar avall i recarregar. Torna a demanar el que la pantalla té a la vista de cada clau;
 * si falla, es queda el que ja hi havia i s'avisa.
 */
export function useReload(...keys: readonly QueryKey[]) {
  const { t } = useTranslation();
  const { show } = useSnackbar();
  const client = useQueryClient();
  const id = JSON.stringify(keys);
  return useCallback(async () => {
    const queryKeys = JSON.parse(id) as QueryKey[];
    const failed = await Promise.all(queryKeys.map(async (queryKey) => {
      await client.refetchQueries({ queryKey, type: 'active' });
      return client.getQueryCache().findAll({ queryKey, type: 'active' }).some(({ state }) => state.status === 'error' || state.fetchStatus === 'paused');
    }));
    if (failed.some(Boolean)) show(t('state.reloadFailed'), undefined, 'warning');
  }, [client, id, show, t]);
}
