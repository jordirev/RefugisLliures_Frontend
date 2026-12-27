import React from 'react';
import { Hero, IconBadge, Logo, Text, type IconName } from '../../../design-system';

export function EntryHero({ title, subtitle, icon, logoWidth, height, fill }: { title: string; subtitle?: string; icon?: IconName; logoWidth?: number; height: number; fill?: boolean }) {
  return (
    <Hero height={height} fill={fill}>
      {icon ? <IconBadge icon={icon} /> : <Logo width={logoWidth ?? 110} />}
      <Text variant="display" tone="onBrand">{title}</Text>
      {subtitle ? <Text tone="onBrandSoft">{subtitle}</Text> : null}
    </Hero>
  );
}
