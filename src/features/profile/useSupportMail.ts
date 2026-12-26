import { Linking } from 'react-native';
import { SUPPORT_EMAIL } from '../../config/legal';
import { useAuth } from '../../contexts/AuthContext';
import { useSnackbar } from '../../design-system';
import { useTranslation } from '../../hooks/useTranslation';

/**
 * Obre el correu del telèfon amb un missatge per a nosaltres. Si no n'hi ha cap, diu l'adreça.
 * El remitent el posa l'app de correu i no se li pot dir quin: el compte de la sessió va escrit al missatge.
 */
export function useSupportMail() {
  const { t } = useTranslation();
  const { show } = useSnackbar();
  const { firebaseUser } = useAuth();
  return (subject: string) => {
    const body = firebaseUser?.email ? `&body=${encodeURIComponent(`\n\n${t('helpPage.mailAccount', { email: firebaseUser.email })}`)}` : '';
    Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}${body}`)
      .catch(() => show(t('helpPage.mailFailed', { email: SUPPORT_EMAIL }), undefined, 'warning'));
  };
}
