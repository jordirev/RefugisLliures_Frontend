import React from 'react';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { Card, ListRow, Rows } from '../../../design-system';
import { useRenovations } from '../../../hooks/useRenovationsQuery';
import { useTranslation } from '../../../hooks/useTranslation';
import { formatRange, soonAt } from '../renovationView';

export function RenovationNotice({ refugeId, today }: { refugeId: string; today: string }) {
  const { t, i18n } = useTranslation();
  const navigation = useAppNavigation();
  const { data } = useRenovations();
  const items = soonAt(data ?? [], refugeId, today);
  if (!items.length) return null;
  return (
    <Card>
      <Rows>
        {items.map(({ id, ini_date, fin_date }) => (
          <ListRow
            key={id}
            testID={`renovation-notice-${id}`}
            icon="tools"
            title={t(ini_date > today ? 'reform.noticeSoon' : 'reform.noticeNow')}
            subtitle={formatRange(ini_date, fin_date, i18n.language, t)}
            onPress={() => navigation.navigate('Renovation', { id })}
          />
        ))}
      </Rows>
    </Card>
  );
}
