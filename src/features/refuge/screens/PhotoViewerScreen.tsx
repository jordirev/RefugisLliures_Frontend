import React, { useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import type { RootStackParamList } from '../../../shell/navigation/types';
import { Avatar, Column, IconButton, LightStatusBar, Menu, Row, Screen, Text, spacing, useGoBack, useScreenInsets, themed, useThemed, type MenuItem } from '../../../design-system';
import { useAuth } from '../../../contexts/AuthContext';
import { useIsAdmin } from '../../../hooks/useIsAdmin';
import { useMediaReports } from '../../../hooks/useMediaModerationQuery';
import { useDeleteRefugeMedia } from '../../../hooks/useRefugeMediaQuery';
import { useTranslation } from '../../../hooks/useTranslation';
import type { ImageMetadata } from '../../../models';
import { formatLongDate } from '../../../utils/dates';
import { fullSource, isVideo } from '../../shared/refugeView';
import { useAuthor } from '../../shared/useAuthor';
import { useUndoableRemoval } from '../../shared/useUndoableRemoval';
import { ZoomablePhoto } from '../../shared/ZoomablePhoto';
import { SourceTag, sourceName } from '../components/SourceTag';
import { photoDate } from '../photoGroups';
import { useRefugePhotos } from '../useRefugeSheet';

function Video({ uri, width, height, active }: { uri: string; width: number; height: number; active: boolean }) {
  const player = useVideoPlayer(uri);
  React.useEffect(() => {
    if (!active) player.pause();
  }, [active, player]);
  return <VideoView player={player} style={{ width, height }} contentFit="contain" nativeControls fullscreenOptions={{ enable: true }} />;
}

function Page({ photo, width, height, active, onZoom }: { photo: ImageMetadata; width: number; height: number; active: boolean; onZoom: (zoomed: boolean) => void }) {
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const { name } = useAuthor(photo.creator_uid);
  return (
    <View style={[styles.page, { width, height }]}>
      {isVideo(photo) ? (active ? <Video uri={photo.url} width={width} height={height} active={active} /> : null) : <ZoomablePhoto source={fullSource(photo)} width={width} height={height} active={active} label={t('photo.alt', { name })} onZoom={onZoom} />}
    </View>
  );
}

function Caption({ photo, onMore }: { photo: ImageMetadata; onMore: () => void }) {
  const { t, i18n } = useTranslation();
  const { name, avatar } = useAuthor(photo.creator_uid);
  const imported = sourceName(photo.external_source_url) !== null;
  return (
    <Row gap={spacing.s12}>
      {imported ? null : <Avatar {...avatar} size={42} />}
      <Column flex={1} gap={imported ? spacing.s4 : 0}>
        {imported ? <SourceTag url={photo.external_source_url} /> : <Text weight="semibold" tone="onBrand" numberOfLines={1}>{name}</Text>}
        <Text variant="small" tone="onBrandSoft">{formatLongDate(photoDate(photo), i18n.language)}</Text>
      </Column>
      <IconButton testID="photo-more" icon="more" iconSize={24} look="onDark" label={t('photo.viewer.more')} onPress={onMore} />
    </Row>
  );
}

export function PhotoViewerScreen() {
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const goBack = useGoBack();
  const { params } = useRoute<RouteProp<RootStackParamList, 'PhotoViewer'>>();
  const { refugeId, photoKey } = params;
  const { width } = useWindowDimensions();
  const { top, bottom } = useScreenInsets();
  const { firebaseUser } = useAuth();
  const isAdmin = useIsAdmin();
  const { data: reports } = useMediaReports('pending', isAdmin);
  const { hidden, remove } = useUndoableRemoval();
  const { mutateAsync: deletePhoto } = useDeleteRefugeMedia();
  const { photos: all, isLoading } = useRefugePhotos(refugeId);
  const photos = all.filter((item) => !hidden.has(item.key));
  const [currentKey, setCurrentKey] = useState(photoKey);
  const [zoomed, setZoomed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [height, setHeight] = useState(0);
  const list = useRef<FlatList<ImageMetadata>>(null);

  const index = Math.max(0, photos.findIndex((item) => item.key === currentKey));
  const photo = photos[index] as ImageMetadata | undefined;
  const report = reports?.find((item) => item.media_key === photo?.key);
  const isMine = photo?.creator_uid === firebaseUser?.uid;

  const menu: MenuItem[] = [];
  if (photo && !isMine) menu.push({ icon: 'flag', label: t('photo.viewer.report'), testID: 'photo-report', onPress: () => navigation.navigate('Report', { target: 'media', id: photo.key, refugeId }) });
  if (report) menu.push({ icon: 'shield', label: t('photo.viewer.moderate'), testID: 'photo-moderate', onPress: () => navigation.navigate('ReviewReport', { id: report.id }) });
  if (photo && (isMine || (isAdmin && !report))) {
    menu.push({
      icon: 'trash', label: t('photo.viewer.delete'), tone: 'danger', testID: 'photo-delete',
      onPress: () => {
        remove(photo.key, t('photo.viewer.deleted'), () => deletePhoto({ refugeId, mediaKey: photo.key, experienceId: photo.experience_id, creatorUid: photo.creator_uid }));
        goBack();
      },
    });
  }

  return (
    <Screen testID="photo-viewer" style={styles.screen}>
      <LightStatusBar />
      <Row style={[styles.header, { paddingTop: top }]}>
        <IconButton testID="header-back" icon="close" look="onDark" label={t('photo.viewer.close')} onPress={goBack} />
        <Text weight="semibold" tone="onBrand" align="center" numeric style={styles.flex} testID="photo-count">{photos.length ? t('photo.viewer.count', { index: index + 1, total: photos.length }) : ''}</Text>
        <View style={styles.side} />
      </Row>
      <View testID="photo-area" style={styles.flex} onLayout={(event: LayoutChangeEvent) => setHeight(event.nativeEvent.layout.height)}>
        {photo && height ? (
          <FlatList
            ref={list}
            testID="photo-pages"
            key={width}
            data={photos}
            horizontal
            pagingEnabled
            scrollEnabled={!zoomed}
            initialScrollIndex={index}
            getItemLayout={(_data, position) => ({ length: width, offset: width * position, index: position })}
            keyExtractor={(item) => item.key}
            renderItem={({ item }) => <Page photo={item} width={width} height={height} active={item.key === photo.key} onZoom={setZoomed} />}
            onScroll={(event) => {
              const next = photos[Math.round(event.nativeEvent.contentOffset.x / width)];
              if (next && next.key !== currentKey) {
                setCurrentKey(next.key);
                setMenuOpen(false);
              }
            }}
            scrollEventThrottle={32}
            windowSize={3}
            initialNumToRender={1}
            showsHorizontalScrollIndicator={false}
          />
        ) : null}
        {!isLoading && !photo ? <View style={styles.gone}><Text tone="onBrand" align="center">{t('photo.viewer.gone')}</Text></View> : null}
      </View>
      {menuOpen ? <Pressable style={StyleSheet.absoluteFill} onPress={() => setMenuOpen(false)} accessibilityLabel={t('photo.viewer.close')} /> : null}
      {photo ? <View style={[styles.caption, { paddingBottom: bottom + 12 }]}><Caption photo={photo} onMore={() => setMenuOpen(!menuOpen)} /></View> : null}
      {menuOpen ? <View style={[styles.menu, { bottom: bottom + 66 }]}><Menu items={menu} /></View> : null}
    </Screen>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  flex: { flex: 1 },
  screen: { backgroundColor: colors.photoBackground },
  header: { paddingHorizontal: spacing.s16, paddingBottom: spacing.s8 },
  side: { width: 44 },
  page: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  gone: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  caption: { paddingTop: spacing.s16, paddingLeft: spacing.s20, paddingRight: spacing.s16 },
  menu: { position: 'absolute', right: spacing.s16 },
}));
