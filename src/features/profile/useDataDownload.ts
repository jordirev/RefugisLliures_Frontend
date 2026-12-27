import { useMutation } from '@tanstack/react-query';
import { useSnackbar } from '../../design-system';
import { useTranslation } from '../../hooks/useTranslation';
import { userRepository } from '../../repositories';
import { toISODate } from '../../utils/dates';
import { embedDrawing, embedFonts } from '../shared/pdf/embed';
import { savePdf } from '../shared/pdf/savePdf';
import { fileNameOf, saveFile } from '../shared/saveFile';
import { myDataHtml } from './pdf/myDataHtml';

const LOGO = require('../../assets/images/logo-white.png');
export type DataFormat = 'pdf' | 'json';

export function useDataDownload(uid: string) {
  const { t, i18n } = useTranslation();
  const { show } = useSnackbar();
  const { mutate, isPending, variables } = useMutation({
    mutationFn: async (format: DataFormat) => {
      const today = toISODate(new Date());
      const name = `refugis-lliures-${today}`;
      const data = await userRepository.exportData(uid);
      if (format === 'json') return saveFile(fileNameOf(name, 'json'), 'application/json', JSON.stringify(data, null, 2));
      const [logo, fonts] = await Promise.all([embedDrawing(LOGO, 600), embedFonts()]);
      return savePdf(name, myDataHtml({ data, logo, fonts, today }, t, i18n.language));
    },
    onSuccess: (saved) => saved && show(t('refugePage.fileSaved')),
    onError: () => show(t('prefs.downloadDataFailed'), undefined, 'warning'),
  });
  return { downloading: isPending ? variables : null, download: (format: DataFormat) => { if (!isPending) mutate(format); } };
}
