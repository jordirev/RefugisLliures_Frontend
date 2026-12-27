import { useMutation } from '@tanstack/react-query';
import { useSnackbar } from '../../design-system';
import { useTranslation } from '../../hooks/useTranslation';
import { userRepository } from '../../repositories';
import { toISODate } from '../../utils/dates';
import { saveFile } from '../shared/saveFile';

export function useDataDownload() {
  const { t } = useTranslation();
  const { show } = useSnackbar();
  const { mutate, isPending } = useMutation({
    mutationFn: async (uid: string) => {
      const data = await userRepository.exportData(uid);
      return saveFile(`refugis-lliures-${toISODate(new Date())}.json`, 'application/json', JSON.stringify(data, null, 2));
    },
    onSuccess: (saved) => saved && show(t('refugePage.fileSaved')),
    onError: () => show(t('prefs.downloadDataFailed'), undefined, 'warning'),
  });
  return { isDownloading: isPending, download: (uid: string) => { if (!isPending) mutate(uid); } };
}
