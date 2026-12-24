import React from 'react';
import { Hero, IconBadge, Logo, Text, type IconName } from '../../../design-system';

/** Capçalera verda de l'entrada: el logotip o una icona, i el títol. */
export function EntryHero({ title, subtitle, icon, logoWidth, height }: { title: string; subtitle?: string; icon?: IconName; logoWidth?: number; height: number }) {
  return (
    <Hero height={height}>
      {icon ? <IconBadge icon={icon} /> : <Logo width={logoWidth ?? 110} />}
      <Text variant="display" tone="onBrand">{title}</Text>
      {subtitle ? <Text tone="onBrandSoft">{subtitle}</Text> : null}
    </Hero>
  );
}
