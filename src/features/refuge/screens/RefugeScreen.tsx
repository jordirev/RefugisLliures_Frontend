import React from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, useReducedMotion } from 'react-native-reanimated';
import { usePreventRemove, useRoute, type RouteProp } from '@react-navigation/native';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import type { RefugeSection, RootStackParamList } from '../../../shell/navigation/types';
import { Button, Column, Footer, Header, Screen, SectionTabs, Skeleton, duration, layout, spacing, themed, useThemed } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import { ErrorState } from '../../shared/ErrorState';
import { placeOf } from '../../shared/refugeView';
import { useReload } from '../../shared/useReload';
import { DoubtsSection } from '../components/DoubtsSection';
import { ExperiencesSection } from '../components/ExperiencesSection';
import { InfoLayer } from '../components/InfoLayer';
import { InfoSection } from '../components/InfoSection';
import { PhotosSection } from '../components/PhotosSection';
import { RefugeHero } from '../components/RefugeHero';
import { useRefugeSheet } from '../useRefugeSheet';

const SECTIONS: readonly RefugeSection[] = ['info', 'experiences', 'doubts', 'photos'];

/** Fitxa d'un refugi. Les seccions són la mateixa pantalla: canviar-ne no omple l'historial. */
export function RefugeScreen() {
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const { params } = useRoute<RouteProp<RootStackParamList, 'Refuge'>>();
  const { id, section = 'info' } = params;
  const { refuge, isError, retry, photos, photosReady, week, today, experienceCount, lastExperience } = useRefugeSheet(id);
  const reload = useReload(['refuges', 'detail', id], ['refugeMedia', id], ['experiences', 'refuge', id], ['refugeVisits', 'refuge', id], ['renovations', 'refuge', id]);
  const reduced = useReducedMotion();
  const setSection = (next: RefugeSection) => navigation.setParams({ section: next } as never);
  // Enrere des d'una altra secció torna primer a Informació, i des d'allà d'on s'havia vingut
  usePreventRemove(section !== 'info', ({ data: { action } }) => {
    if (action.type === 'GO_BACK' || action.type === 'POP') setSection('info');
    else navigation.dispatch(action);
  });
  const tabs = <SectionTabs value={section} onChange={setSection} tabs={SECTIONS.map((value) => ({ value, label: t(`refugePage.sections.${value}`) }))} />;

  if (isError) return <Screen><Header title="" /><ErrorState title={t('state.errorRefuge')} onRetry={retry} /></Screen>;
  if (!refuge) {
    return (
      <Screen testID="refuge-loading">
        <Header title="" />
        <Column gap={spacing.s14} style={styles.loading}><Skeleton width="100%" height={220} rounded={28} /><Skeleton width="70%" height={30} /><Skeleton width="40%" height={16} /><Skeleton width="100%" height={130} rounded={20} /></Column>
      </Screen>
    );
  }
  const header = <Header title={refuge.name} subtitle={placeOf(refuge)} />;
  const fadeIn = reduced ? undefined : FadeIn.duration(duration.color);
  const goToForm = () => navigation.navigate('ExperienceForm', { refugeId: id });
  return (
    <Screen testID="refuge-screen">
      <InfoLayer
        covered={section !== 'info'}
        reload={reload}
        header={header}
        tabs={tabs}
        hero={<RefugeHero refuge={refuge} photos={photos} photosReady={photosReady} experienceCount={experienceCount} lastExperience={lastExperience} onOpenPhotos={() => (photos.length ? setSection('photos') : navigation.navigate('UploadPhotos', { refugeId: id }))} />}
        footer={
          <Footer>
            <View style={styles.flex}><Button testID="refuge-going" icon="calendar" label={t('refugePage.going')} onPress={() => navigation.navigate('RefugeVisits', { id })} /></View>
            <View style={styles.flex}><Button testID="refuge-been" kind="secondary" label={t('refugePage.been')} onPress={() => navigation.navigate('VisitReport', { refugeId: id })} style={styles.narrow} /></View>
          </Footer>
        }
      >
        <InfoSection refuge={refuge} week={week} today={today} />
      </InfoLayer>
      {section === 'info' ? null : (
        <Animated.View entering={fadeIn} exiting={reduced ? undefined : FadeOut.duration(duration.press)} style={styles.over}>
          {header}
          {tabs}
          <Animated.View key={section} entering={fadeIn} style={styles.flex}>
            {section === 'experiences' ? <ExperiencesSection refuge={refuge} /> : null}
            {section === 'doubts' ? <DoubtsSection refugeId={id} /> : null}
            {section === 'photos' ? <PhotosSection refugeId={id} /> : null}
            {section === 'experiences' ? <Footer vertical><Button testID="tell-experience" label={t('experience.tell')} onPress={goToForm} /></Footer> : null}
            {section === 'photos' ? <Footer vertical><Button testID="add-photos" icon="camera" label={t('photo.add')} onPress={() => navigation.navigate('UploadPhotos', { refugeId: id })} /></Footer> : null}
          </Animated.View>
        </Animated.View>
      )}
    </Screen>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  flex: { flex: 1 },
  narrow: { paddingHorizontal: spacing.s8 },
  over: { ...StyleSheet.absoluteFill, backgroundColor: colors.background },
  loading: { width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center', paddingHorizontal: layout.gutter },
}));
