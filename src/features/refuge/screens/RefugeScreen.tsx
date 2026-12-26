import React from 'react';
import { StyleSheet, View } from 'react-native';
import { usePreventRemove, useRoute, type RouteProp } from '@react-navigation/native';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import type { RefugeSection, RootStackParamList } from '../../../shell/navigation/types';
import { Button, Column, Footer, Header, Screen, SectionTabs, Skeleton, layout, radius, spacing, usePagePosition } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import { ErrorState } from '../../shared/ErrorState';
import { placeOf } from '../../shared/refugeView';
import { useReload } from '../../shared/useReload';
import { DoubtsSection } from '../components/DoubtsSection';
import { ExperiencesSection } from '../components/ExperiencesSection';
import { InfoSection } from '../components/InfoSection';
import { PhotosSection } from '../components/PhotosSection';
import { RefugeHero } from '../components/RefugeHero';
import { RefugePages } from '../components/RefugePages';
import { useRefugeSheet } from '../useRefugeSheet';

const SECTIONS: readonly RefugeSection[] = ['info', 'experiences', 'doubts', 'photos'];

/** Fitxa d'un refugi. Les seccions són la mateixa pantalla: canviar-ne no omple l'historial. */
export function RefugeScreen() {
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const { params } = useRoute<RouteProp<RootStackParamList, 'Refuge'>>();
  const { id, section = 'info' } = params;
  const { refuge, isError, retry, photos, photosReady, photosLoading, week, today, experienceCount, lastExperience } = useRefugeSheet(id);
  const reload = useReload(['refuges', 'detail', id], ['refugeMedia', id], ['experiences', 'refuge', id], ['refugeVisits', 'refuge', id], ['renovations', 'refuge', id]);
  const index = SECTIONS.indexOf(section);
  const position = usePagePosition(index);
  const setSection = (next: RefugeSection) => navigation.setParams({ section: next } as never);
  // Enrere des d'una altra secció torna primer a Informació, i des d'allà d'on s'havia vingut
  usePreventRemove(section !== 'info', ({ data: { action } }) => {
    if (action.type === 'GO_BACK' || action.type === 'POP') setSection('info');
    else navigation.dispatch(action);
  });
  if (isError) return <Screen><Header title="" /><ErrorState title={t('state.errorRefuge')} onRetry={retry} /></Screen>;
  if (!refuge) {
    return (
      <Screen testID="refuge-loading">
        <Header title="" />
        <Column gap={spacing.s14} style={styles.loading}><Skeleton width="100%" height={220} rounded={28} /><Skeleton width="70%" height={30} /><Skeleton width="40%" height={16} /><Skeleton width="100%" height={130} rounded={20} /></Column>
      </Screen>
    );
  }
  return (
    <Screen testID="refuge-screen">
      <RefugePages
        index={index}
        onChange={(next) => setSection(SECTIONS[next])}
        position={position}
        reload={reload}
        header={<Header title={refuge.name} subtitle={placeOf(refuge)} />}
        tabs={<SectionTabs value={section} onChange={setSection} position={position} tabs={SECTIONS.map((value) => ({ value, label: t(`refugePage.sections.${value}`) }))} />}
        hero={<RefugeHero refuge={refuge} photos={photos} photosReady={photosReady} photosLoading={photosLoading} experienceCount={experienceCount} lastExperience={lastExperience} onOpenPhotos={() => (photos.length ? setSection('photos') : navigation.navigate('UploadPhotos', { refugeId: id }))} />}
        info={<InfoSection refuge={refuge} week={week} today={today} />}
        infoFooter={
          <Footer>
            <View style={styles.flex}><Button testID="refuge-going" icon="calendar" label={t('refugePage.going')} onPress={() => navigation.navigate('RefugeVisits', { id })} /></View>
            <View style={styles.flex}><Button testID="refuge-been" kind="secondary" label={t('refugePage.been')} onPress={() => navigation.navigate('VisitReport', { refugeId: id })} style={styles.narrow} /></View>
          </Footer>
        }
        placeholder={<View style={[styles.loading, styles.placeholder]}><Skeleton width="100%" height={150} rounded={radius.card} /><Skeleton width="100%" height={150} rounded={radius.card} /></View>}
      >
        {[
          <View key="experiences" style={styles.flex}>
            <ExperiencesSection refuge={refuge} />
            <Footer vertical><Button testID="tell-experience" label={t('experience.tell')} onPress={() => navigation.navigate('ExperienceForm', { refugeId: id })} /></Footer>
          </View>,
          <DoubtsSection key="doubts" refugeId={id} />,
          <View key="photos" style={styles.flex}>
            <PhotosSection refugeId={id} />
            <Footer vertical><Button testID="add-photos" icon="camera" label={t('photo.add')} onPress={() => navigation.navigate('UploadPhotos', { refugeId: id })} /></Footer>
          </View>,
        ]}
      </RefugePages>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  narrow: { paddingHorizontal: spacing.s8 },
  loading: { width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center', paddingHorizontal: layout.gutter },
  placeholder: { paddingTop: spacing.s16, gap: spacing.s10 },
});
