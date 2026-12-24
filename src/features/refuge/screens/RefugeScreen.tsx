import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import type { RefugeSection, RootStackParamList } from '../../../shell/navigation/types';
import { Button, Column, Footer, Header, Screen, SectionTabs, Skeleton, colors, layout, spacing } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import { ErrorState } from '../../shared/ErrorState';
import { placeOf } from '../../shared/refugeView';
import { DoubtsSection } from '../components/DoubtsSection';
import { ExperiencesSection } from '../components/ExperiencesSection';
import { InfoSection } from '../components/InfoSection';
import { PhotosSection } from '../components/PhotosSection';
import { RefugeHero } from '../components/RefugeHero';
import { useRefugeSheet } from '../useRefugeSheet';

const SECTIONS: readonly RefugeSection[] = ['info', 'experiences', 'doubts', 'photos'];

/** Fitxa d'un refugi. Les seccions són la mateixa pantalla: canviar-ne no omple l'historial. */
export function RefugeScreen() {
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const { params } = useRoute<RouteProp<RootStackParamList, 'Refuge'>>();
  const { id, section = 'info' } = params;
  const { refuge, isError, retry, photos, photosReady, week, today, experienceCount, lastExperience } = useRefugeSheet(id);
  const setSection = (next: RefugeSection) => navigation.setParams({ section: next } as never);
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
  const goToForm = () => navigation.navigate('ExperienceForm', { refugeId: id });
  return (
    <Screen testID="refuge-screen">
      {section === 'info' ? (
        <>
          <ScrollView stickyHeaderIndices={[1]} showsVerticalScrollIndicator={false} style={styles.flex}>
            <RefugeHero refuge={refuge} photos={photos} photosReady={photosReady} experienceCount={experienceCount} lastExperience={lastExperience} onOpenPhotos={() => (photos.length ? setSection('photos') : navigation.navigate('UploadPhotos', { refugeId: id }))} />
            <View style={styles.tabs}>{tabs}</View>
            <InfoSection refuge={refuge} week={week} today={today} />
          </ScrollView>
          <Footer>
            <View style={styles.flex}><Button testID="refuge-going" icon="calendar" label={t('refugePage.going')} onPress={() => navigation.navigate('RefugeVisits', { id })} /></View>
            <View style={styles.flex}><Button testID="refuge-been" kind="secondary" label={t('refugePage.been')} onPress={goToForm} style={styles.narrow} /></View>
          </Footer>
        </>
      ) : (
        <>
          <Header title={refuge.name} subtitle={placeOf(refuge)} />
          {tabs}
          {section === 'experiences' ? <ExperiencesSection refuge={refuge} /> : null}
          {section === 'doubts' ? <DoubtsSection refugeId={id} /> : null}
          {section === 'photos' ? <PhotosSection refugeId={id} /> : null}
          {section === 'experiences' ? <Footer vertical><Button testID="tell-experience" label={t('experience.tell')} onPress={goToForm} /></Footer> : null}
          {section === 'photos' ? <Footer vertical><Button testID="add-photos" icon="camera" label={t('photo.add')} onPress={() => navigation.navigate('UploadPhotos', { refugeId: id })} /></Footer> : null}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  narrow: { paddingHorizontal: spacing.s8 },
  tabs: { backgroundColor: colors.background },
  loading: { width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center', paddingHorizontal: layout.gutter },
});
