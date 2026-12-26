import React from 'react';
import { Hero, IconBadge, Logo, Text, type IconName } from '../../../design-system';

/** Capçalera verda de l'entrada: el logotip o una icona, i el títol. Amb `fill` ocupa l'alçada que sobra, i `height` és la mínima. */
export function EntryHero({ title, subtitle, icon, logoWidth, height, fill }: { title: string; subtitle?: string; icon?: IconName; logoWidth?: number; height: number; fill?: boolean }) {
  return (
    <Hero height={height} fill={fill}>
      {icon ? <IconBadge icon={icon} /> : <Logo width={logoWidth ?? 110} />}
      <Text variant="display" tone="onBrand">{title}</Text>
      {subtitle ? <Text tone="onBrandSoft">{subtitle}</Text> : null}
    </Hero>
  );
}
