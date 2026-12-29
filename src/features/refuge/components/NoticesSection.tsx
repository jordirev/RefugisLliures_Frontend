import React from 'react';
import { NoticeList } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import type { Location } from '../../../models';
import { useRenovationNotices } from '../../renovations';
import { useAvalancheNotice } from '../useAvalancheNotice';

export function NoticesSection({ refuge }: { refuge: Location }) {
  const { t } = useTranslation();
  const avalanche = useAvalancheNotice(refuge);
  const renovations = useRenovationNotices(refuge.id);
  return <NoticeList testID="refuge-notices" title={t('refugePage.notices')} notices={avalanche ? [avalanche, ...renovations] : renovations} />;
}
