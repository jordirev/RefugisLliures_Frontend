import { useAppNavigation } from '../../shell/navigation/useAppNavigation';
import type { Notice } from '../../design-system';
import { useTranslation } from '../../hooks/useTranslation';
import { getTodayMadridDateString } from '../../utils/visitLimits';
import { useOpenRenovations } from '../shared/useOpenRenovations';
import { descriptionOf, formatRange, soonAt } from './renovationView';

export function useRenovationNotices(refugeId: string): Notice[] {
  const { t, i18n } = useTranslation();
  const navigation = useAppNavigation();
  const { data } = useOpenRenovations();
  const today = getTodayMadridDateString();
  return soonAt(data ?? [], refugeId, today).map((item) => ({
    id: `renovation-notice-${item.id}`,
    icon: 'tools',
    title: t(item.ini_date > today ? 'reform.noticeSoon' : 'reform.noticeNow'),
    text: formatRange(item.ini_date, item.fin_date, i18n.language, t),
    quote: descriptionOf(item),
    action: { testID: `open-renovation-${item.id}`, label: t('reform.noticeOpen'), icon: 'chevronRight', onPress: () => navigation.navigate('Renovation', { id: item.id }) },
  }));
}
