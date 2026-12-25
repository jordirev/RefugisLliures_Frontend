import { Linking } from 'react-native';
import { SUPPORT_EMAIL } from '../../config/legal';
import { useSnackbar } from '../../design-system';
import { useTranslation } from '../../hooks/useTranslation';

/** Obre el correu del telèfon amb un missatge per a nosaltres. Si no n'hi ha cap, diu l'adreça. */
export function useSupportMail() {
  const { t } = useTranslation();
  const { show } = useSnackbar();
  return (subject: string) => {
    Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}`)
      .catch(() => show(t('helpPage.mailFailed', { email: SUPPORT_EMAIL }), undefined, 'warning'));
  };
}
