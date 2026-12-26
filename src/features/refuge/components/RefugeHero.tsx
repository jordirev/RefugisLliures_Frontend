import React, { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { BusyIcon, Card, Column, ConditionMark, HeartButton, Icon, IconButton, KindTag, Press, Row, Text, Photo, breakpoints, layout, radius, shadows, spacing, useGoBack, useScreenInsets, useSnackbar, themed, useColors, useThemed, type IconName } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import type { ImageMetadata, Location } from '../../../models';
import { formatAge } from '../../../utils/dates';
import { formatAltitude } from '../../../utils/numbers';
import { conditionOf, isVideo, kindOf, placeOf } from '../../shared/refugeView';
import { useCover } from '../../shared/useCover';
import { useSavedRefuge } from '../../shared/useSavedRefuge';

const HERO_HEIGHT = 340;

function Fact({ icon, value, label, flex, first }: { icon: React.ReactNode; value: string; label: string; flex: number; first?: boolean }) {
  const styles = useThemed(sheet);
  const { width } = useWindowDimensions();
  return (
    <Column gap={5} style={[styles.fact, { flex }, first ? null : styles.divided]} accessible accessibilityLabel={`${label}: ${value}`}>
      <Row gap={spacing.s6}>
        {icon}
        <Text variant={width < breakpoints.compact ? 'body' : 'section'} weight="bold" accessibilityRole="text" numeric numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.15} style={styles.factValue}>{value}</Text>
      </Row>
      <Text variant="caption" tone="soft" numberOfLines={1} maxFontSizeMultiplier={1.2}>{label}</Text>
    </Column>
  );
}

function LastTime({ icon, value, label, divided }: { icon: IconName; value: string; label: string; divided?: boolean }) {
  const colors = useColors();
  const styles = useThemed(sheet);
  return (
    <Row gap={spacing.s10} style={[styles.last, divided ? styles.divided : null]}>
      <Icon name={icon} size={20} color={colors.accentText} />
      <Column flex={1}>
        <Text weight="semibold" numberOfLines={1}>{value}</Text>
        <Text variant="caption" tone="soft" numberOfLines={1}>{label}</Text>
      </Column>
    </Row>
  );
}

interface RefugeHeroProps { refuge: Location; photos: readonly ImageMetadata[]; photosReady: boolean; photosLoading: boolean; experienceCount: number | null; lastExperience: string | null; onOpenPhotos: () => void }

/** Foto, nom i les dades que decideixen si hi vas: altitud, places i estat. */
export function RefugeHero({ refuge, photos, photosReady, photosLoading, experienceCount, lastExperience, onOpenPhotos }: RefugeHeroProps) {
  const colors = useColors();
  const styles = useThemed(sheet);
  const { t, i18n } = useTranslation();
  const navigation = useAppNavigation();
  const goBack = useGoBack();
  const { width } = useWindowDimensions();
  const { top } = useScreenInsets();
  const { show } = useSnackbar();
  const { saved, toggle } = useSavedRefuge(refuge.id);
  const image = useCover(refuge);
  const [coverLoading, setCoverLoading] = useState(false);
  const condition = conditionOf(refuge);
  const kind = kindOf(refuge.type);
  const lastTimes: { icon: IconName; value: string; label: string }[] = [
    ...(refuge.last_visit_on ? [{ icon: 'user' as const, value: formatAge(refuge.last_visit_on, t), label: t('refugePage.lastVisit') }] : []),
    ...(lastExperience ? [{ icon: 'chat' as const, value: formatAge(lastExperience, t), label: t('refugePage.lastExperience') }] : []),
  ];
  const cover = photos.find((photo) => !isVideo(photo) && photo.url === refuge.images_metadata?.[0]?.url) ?? photos.find((photo) => !isVideo(photo));
  const toggleSaved = () => {
    toggle();
    show(t(saved ? 'refugePage.unsaved' : 'refugePage.saved'), saved ? toggle : undefined);
  };

  return (
    <View>
      <View style={[styles.hero, { height: width >= 700 ? 420 : HERO_HEIGHT }]}>
        <Press feedback="none" accessibilityLabel={t('refugePage.openPhotos')} disabled={!cover} onPress={() => cover && navigation.navigate('PhotoViewer', { refugeId: refuge.id, photoKey: cover.key })} style={styles.fill}>
          <Photo source={image} style={styles.fill} onLoading={setCoverLoading} />
        </Press>
        <Row gap={spacing.s8} style={[styles.heroTop, { top }]}>
          <IconButton testID="header-back" icon="arrowLeft" label={t('ds.back')} look="raised" onPress={goBack} />
          <View style={styles.flex} />
          <HeartButton testID="refuge-save" saved={saved} onToggle={toggleSaved} style={styles.heart} />
        </Row>
        {photosReady || photosLoading ? (
          <Press testID="refuge-photos" accessibilityLabel={t(photosReady ? 'refugePage.openPhotos' : 'refugePage.photosLoading')} accessibilityState={{ busy: photosLoading || coverLoading }} disabled={!photosReady} onPress={onOpenPhotos} style={styles.photoCount}>
            <BusyIcon busy={photosLoading || coverLoading} name="camera" size={18} color={colors.textOnBrand} />
            <Text variant="small" weight="semibold" tone="onBrand">{!photosReady ? t('refugePage.photosLoading') : photos.length ? t('refugePage.photoCount', { count: photos.length }) : t('refugePage.addFirstPhoto')}</Text>
          </Press>
        ) : null}
      </View>
      <View style={styles.sheet}>
        <Column gap={spacing.s14} style={styles.content}>
          <Column gap={spacing.s4}>
            <Text variant="title" testID="refuge-name">{refuge.name}</Text>
            <Text tone="soft">{placeOf(refuge)}</Text>
          </Column>
          <Row gap={spacing.s8} wrap>
            <KindTag kind={kind} />
            <Text variant="small" tone="soft">{t(`refugePage.hint.${kind}`)}</Text>
          </Row>
          <Card>
            <View style={styles.facts}>
              <Fact first flex={1.25} icon={<Icon name="mountain" size={20} color={colors.accentText} />} value={typeof refuge.altitude === 'number' ? formatAltitude(refuge.altitude, i18n.language) : '–'} label={t('refugePage.altitude')} />
              <Fact flex={0.8} icon={<Icon name="bed" size={20} color={colors.accentText} />} value={typeof refuge.places === 'number' ? String(refuge.places) : '–'} label={t('refugePage.places')} />
              <Fact flex={1.2} icon={condition === null ? null : <ConditionMark level={condition} size={20} />} value={condition === null ? '–' : t(`conditions.${condition}`)} label={condition === null ? t('refugePage.unrated') : experienceCount ? t('refugePage.experienceCount', { count: experienceCount }) : t('refugePage.condition')} />
            </View>
            {lastTimes.length ? <View style={[styles.facts, styles.lastRow]}>{lastTimes.map((item, index) => <LastTime key={item.label} {...item} divided={index > 0} />)}</View> : null}
          </Card>
        </Column>
      </View>
    </View>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  flex: { flex: 1 },
  fill: { width: '100%', height: '100%' },
  hero: { backgroundColor: colors.brandDark, overflow: 'hidden' },
  heroTop: { position: 'absolute', left: layout.gutter, right: layout.gutter },
  heart: { backgroundColor: colors.surface, boxShadow: shadows.low },
  photoCount: { position: 'absolute', right: layout.gutter, bottom: 40, minHeight: layout.touch, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: spacing.s16, borderRadius: radius.pill, backgroundColor: colors.scrim },
  sheet: { marginTop: -28, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, backgroundColor: colors.background },
  content: { width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center', paddingTop: 22, paddingHorizontal: layout.gutter, paddingBottom: spacing.s8 },
  facts: { flexDirection: 'row' },
  fact: { minWidth: 0, paddingVertical: spacing.s14, paddingLeft: spacing.s14 },
  factValue: { lineHeight: 22, flexShrink: 1 },
  divided: { borderLeftWidth: 1, borderLeftColor: colors.line },
  lastRow: { borderTopWidth: 1, borderTopColor: colors.line },
  last: { flex: 1, paddingTop: 11, paddingBottom: spacing.s12, paddingLeft: spacing.s14 },
}));
