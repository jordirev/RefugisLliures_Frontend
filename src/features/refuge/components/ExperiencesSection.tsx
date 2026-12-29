import React, { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { Card, Column, ConditionMark, ConditionTag, EmptyState, Press, Row, Skeleton, Text, Photo, layout, radius, spacing, useFooterSpace, usePullToReload, themed, useThemed, type ConditionLevel } from '../../../design-system';
import { useDeleteExperience, useExperiences } from '../../../hooks/useExperiencesQuery';
import { useTranslation } from '../../../hooks/useTranslation';
import type { Experience, Location } from '../../../models';
import { formatDay, formatLongDate } from '../../../utils/dates';
import { useReload } from '../../shared/useReload';
import { ErrorState } from '../../shared/ErrorState';
import { conditionOf, mediaSource } from '../../shared/refugeView';
import { UnsentCards } from '../../shared/UnsentCards';
import { useUnsent } from '../../shared/useUnsent';
import { useUndoableRemoval } from '../../shared/useUndoableRemoval';
import { AuthorLine, MenuFold, useContentMenu } from './ContentCard';

const LEVELS: readonly ConditionLevel[] = [3, 2, 1, 0];
const isLevel = (value: unknown): value is ConditionLevel => value === 0 || value === 1 || value === 2 || value === 3;

const visitDate = (item: Experience, locale: string) => {
  const date = item.visited_on ?? item.modified_at;
  return date.slice(0, 4) === String(new Date().getFullYear()) ? formatDay(date, locale) : formatLongDate(date, locale);
};

function Summary({ refuge, experiences }: { refuge: Location; experiences: readonly Experience[] }) {
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const level = conditionOf(refuge);
  return (
    <Card padded>
      <Row gap={18}>
        <Column gap={spacing.s6} style={styles.summaryMain}>
          {level !== null ? <ConditionMark level={level} size={44} /> : null}
          <Column>
            <Text variant="figure" numberOfLines={1} adjustsFontSizeToFit>{level === null ? t('refugePage.unrated') : t(`conditions.${level}`)}</Text>
            <Text variant="caption" tone="soft">{t('experience.summary', { count: experiences.length })}</Text>
          </Column>
        </Column>
        <Column gap={spacing.s4} flex={1} style={styles.summaryRows}>
          {LEVELS.map((item) => {
            const count = experiences.filter((experience) => experience.condition === item).length;
            return (
              <Row key={item} gap={spacing.s8} style={styles.summaryRow}>
                <ConditionMark level={item} size={18} />
                <Text variant="small" style={styles.flex}>{t(`conditions.${item}`)}</Text>
                <Text variant="small" weight={count ? 'semibold' : 'regular'} tone={count ? 'default' : 'soft'} numeric>{count || t('experience.none')}</Text>
              </Row>
            );
          })}
        </Column>
      </Row>
    </Card>
  );
}

function ExperienceCard({ experience, refugeId }: { experience: Experience; refugeId: string }) {
  const styles = useThemed(sheet);
  const { t, i18n } = useTranslation();
  const navigation = useAppNavigation();
  const [open, setOpen] = useState(false);
  const { hidden, remove } = useUndoableRemoval();
  const { mutateAsync: deleteExperience } = useDeleteExperience();
  const menu = useContentMenu('experience', experience.id, refugeId, experience.creator_uid, [
    { icon: 'edit', label: t('experience.edit'), onPress: () => navigation.navigate('ExperienceForm', { refugeId, experienceId: experience.id }), testID: `edit-${experience.id}` },
    { icon: 'trash', label: t('experience.delete'), danger: true, testID: `delete-${experience.id}`, onPress: () => remove(experience.id, t('experience.deleted'), () => deleteExperience({ experienceId: experience.id, refugeId })) },
  ]);
  const photos = (experience.images_metadata ?? []).filter(({ key }) => !hidden.has(key));
  return (
    <Card>
      <Column gap={spacing.s12} style={styles.card}>
        <AuthorLine uid={experience.creator_uid} markMe when={visitDate(experience, i18n.language)} tag={isLevel(experience.condition) ? <ConditionTag level={experience.condition} /> : null} menu={menu} open={open} onToggle={() => setOpen(!open)} menuLabel={t('experience.options')} />
        {experience.comment ? <Text style={styles.comment}>{experience.comment}</Text> : null}
        {photos.length ? (
          <Row gap={spacing.s6}>
            {photos.slice(0, 3).map((photo, index) => (
              <Press key={photo.key} testID={`experience-photo-${photo.key}`} accessibilityLabel={t('refugePage.openPhotos')} onPress={() => navigation.navigate('PhotoViewer', { refugeId, photoKey: photo.key })} style={styles.photo}>
                <Photo source={mediaSource(photo)} style={styles.photoImage} />
                {index === 2 && photos.length > 3 ? <View style={styles.morePhotos}><Text variant="section" tone="onBrand" accessibilityRole="text">+{photos.length - 3}</Text></View> : null}
              </Press>
            ))}
          </Row>
        ) : null}
      </Column>
      <MenuFold menu={menu} open={open} />
    </Card>
  );
}

const Gap = () => {
  const styles = useThemed(sheet);
  return <View style={styles.gap} />;
};

export function ExperiencesSection({ refuge }: { refuge: Location }) {
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const { data, isLoading, isError, refetch } = useExperiences(refuge.id);
  const reload = useReload(['experiences', 'refuge', refuge.id]);
  const { hidden } = useUndoableRemoval();
  const pending = useUnsent((job) => (job.kind === 'experience' || (job.kind === 'media' && !!job.experienceId)) && job.refugeId === refuge.id);
  const refreshControl = usePullToReload(reload);
  const footer = useFooterSpace();
  if (isError && !data && !pending.length) return <ErrorState title={t('state.errorGeneric')} onRetry={refetch} />;
  if (isLoading) return <Column gap={spacing.s10} style={styles.list}><Skeleton width="100%" height={136} rounded={radius.card} /><Skeleton width="100%" height={230} rounded={radius.card} /><Skeleton width="100%" height={150} rounded={radius.card} /></Column>;
  const experiences = (data ?? []).filter((item) => !hidden.has(item.id)).sort((a, b) => (b.visited_on ?? b.modified_at).localeCompare(a.visited_on ?? a.modified_at));
  return (
    <FlatList
      testID="experience-list"
      refreshControl={refreshControl}
      style={styles.flex}
      data={experiences}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => <ExperienceCard experience={item} refugeId={refuge.id} />}
      ListHeaderComponent={experiences.length || pending.length ? <View style={styles.header}>{experiences.length ? <Summary refuge={refuge} experiences={experiences} /> : null}<UnsentCards atRefuge items={pending} /></View> : null}
      ListEmptyComponent={pending.length ? null : <EmptyState icon={{ name: 'chat', tone: 'accent' }} title={t('experience.emptyTitle')} text={t('experience.emptyText')} />}
      ItemSeparatorComponent={Gap}
      contentContainerStyle={[styles.list, { paddingBottom: spacing.s8 + footer }]}
      showsVerticalScrollIndicator={false}
    />
  );
}

const sheet = themed((colors) => StyleSheet.create({
  flex: { flex: 1 },
  list: { width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center', paddingTop: spacing.s16, paddingHorizontal: layout.gutter, paddingBottom: spacing.s8 },
  header: { marginBottom: spacing.s10, gap: spacing.s10 },
  gap: { height: spacing.s10 },
  summaryMain: { width: 104 },
  summaryRows: { paddingLeft: 18, borderLeftWidth: 1, borderLeftColor: colors.line },
  summaryRow: { minHeight: 26 },
  card: { padding: spacing.s16 },
  comment: { lineHeight: 24 },
  photo: { flex: 1, minWidth: 0 },
  photoImage: { width: '100%', height: 132, borderRadius: radius.thumb, backgroundColor: colors.surfaceAccent },
  morePhotos: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', borderRadius: radius.thumb, backgroundColor: colors.scrim },
}));
