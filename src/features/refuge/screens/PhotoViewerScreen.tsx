import React, { useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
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
import { VideoPlayer } from '../../shared/VideoPlayer';
import { useUndoableRemoval } from '../../shared/useUndoableRemoval';
import { ZoomablePhoto, type PhotoSize } from '../../shared/ZoomablePhoto';
import { RenovationTag, SourceTag, sourceName } from '../../shared/PhotoTags';
import { photoDate } from '../../shared/photoGroups';
import { useRefugePhotos } from '../../shared/useRefugePhotos';

const TAG_SPACE = 56;

function bottomOf(photo: ImageMetadata, loaded: PhotoSize | null, width: number, height: number) {
  const size = loaded ?? photo;
  if (isVideo(photo) || !size.width || !size.height) return height;
  return (height + Math.min(height, (width * size.height) / size.width)) / 2;
}

function Page({ photo, width, height, tagSpace, active, zoomed, onZoom }: { photo: ImageMetadata; width: number; height: number; tagSpace: number; active: boolean; zoomed: boolean; onZoom: (zoomed: boolean) => void }) {
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const { name } = useAuthor(photo.creator_uid);
  const [size, setSize] = useState<PhotoSize | null>(null);
  return (
    <View style={[styles.page, { width, height: height + tagSpace }]}>
      {isVideo(photo) ? (active ? <VideoPlayer uri={photo.url} active={active} style={{ width, height }} /> : null) : <ZoomablePhoto source={fullSource(photo)} width={width} height={height} active={active} label={t('photo.alt', { name })} onZoom={onZoom} onSize={setSize} />}
      {tagSpace ? <View testID={`photo-tag-${photo.key}`} pointerEvents="box-none" style={[styles.renovation, { top: zoomed ? height : bottomOf(photo, size, width, height) }]}><RenovationTag id={photo.renovation_id} style={styles.centered} /></View> : null}
    </View>
  );
}

const AVATAR = 42;

const textKey = (photo: ImageMetadata, text: 'more' | 'report' | 'moderate' | 'delete' | 'deleted') => `photo.viewer.${isVideo(photo) ? 'video.' : ''}${text}`;

function Caption({ photo, onMore }: { photo: ImageMetadata; onMore: () => void }) {
  const { t, i18n } = useTranslation();
  const { name, avatar } = useAuthor(photo.creator_uid);
  const imported = sourceName(photo.external_source_url) !== null;
  return (
    <Row gap={spacing.s12} testID="photo-author">
      {imported ? null : <Avatar {...avatar} size={AVATAR} />}
      <Column flex={1} gap={imported ? spacing.s4 : 0}>
        {imported ? <SourceTag url={photo.external_source_url} /> : <Text weight="semibold" tone="onBrand" numberOfLines={1}>{name}</Text>}
        <Text variant="small" tone="onBrandSoft">{formatLongDate(photoDate(photo), i18n.language)}</Text>
      </Column>
      <IconButton testID="photo-more" icon="more" iconSize={24} look="onDark" label={t(textKey(photo, 'more'))} onPress={onMore} />
    </Row>
  );
}

export function PhotoViewerScreen() {
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const goBack = useGoBack();
  const { params } = useRoute<RouteProp<RootStackParamList, 'PhotoViewer'>>();
  const { refugeId, photoKey, renovationId } = params;
  const { width } = useWindowDimensions();
  const { top, bottom } = useScreenInsets();
  const { firebaseUser } = useAuth();
  const isAdmin = useIsAdmin();
  const { data: reports } = useMediaReports('pending', isAdmin);
  const { hidden, remove } = useUndoableRemoval();
  const { mutateAsync: deletePhoto } = useDeleteRefugeMedia();
  const { photos: all, isLoading } = useRefugePhotos(refugeId, renovationId);
  const photos = all.filter((item) => !hidden.has(item.key));
  const [currentKey, setCurrentKey] = useState(photoKey);
  const [zoomed, setZoomed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [height, setHeight] = useState(0);
  const tagSpace = renovationId ? 0 : TAG_SPACE;
  const list = useRef<FlatList<ImageMetadata>>(null);

  const index = Math.max(0, photos.findIndex((item) => item.key === currentKey));
  const photo = photos[index] as ImageMetadata | undefined;
  const report = reports?.find((item) => item.media_key === photo?.key);
  const isMine = photo?.creator_uid === firebaseUser?.uid;

  const menu: MenuItem[] = [];
  if (photo && !isMine) menu.push({ icon: 'flag', label: t(textKey(photo, 'report')), testID: 'photo-report', onPress: () => navigation.navigate('Report', { target: 'media', id: photo.key, refugeId }) });
  if (photo && report) menu.push({ icon: 'shield', label: t(textKey(photo, 'moderate')), testID: 'photo-moderate', onPress: () => navigation.navigate('ReviewReport', { id: report.id }) });
  if (photo && (isMine || (isAdmin && !report))) {
    menu.push({
      icon: 'trash', label: t(textKey(photo, 'delete')), tone: 'danger', testID: 'photo-delete',
      onPress: () => {
        remove(photo.key, t(textKey(photo, 'deleted')), () => deletePhoto({ refugeId, mediaKey: photo.key, experienceId: photo.experience_id, creatorUid: photo.creator_uid }));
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
      <View testID="photo-area" style={styles.flex} onLayout={(event: LayoutChangeEvent) => setHeight(event.nativeEvent.layout.height - tagSpace)}>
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
            renderItem={({ item }) => <Page photo={item} width={width} height={height} tagSpace={tagSpace} active={item.key === photo.key} zoomed={zoomed && item.key === photo.key} onZoom={setZoomed} />}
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
      {photo ? (
        <View testID="photo-caption" style={[styles.caption, renovationId ? null : styles.withTagSpace, { paddingBottom: bottom + 12 }]}>
          <Caption photo={photo} onMore={() => setMenuOpen(!menuOpen)} />
        </View>
      ) : null}
      {menuOpen ? <View style={[styles.menu, { bottom: bottom + 66 }]}><Menu items={menu} /></View> : null}
    </Screen>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  flex: { flex: 1 },
  screen: { backgroundColor: colors.photoBackground },
  header: { paddingHorizontal: spacing.s16, paddingBottom: spacing.s8 },
  side: { width: 44 },
  page: { alignItems: 'center', overflow: 'hidden' },
  gone: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  caption: { paddingTop: spacing.s16, paddingLeft: spacing.s20, paddingRight: spacing.s16 },
  withTagSpace: { paddingTop: spacing.s8 },
  renovation: { position: 'absolute', left: 0, right: 0, paddingTop: spacing.s16, paddingHorizontal: spacing.s20 },
  centered: { alignSelf: 'center' },
  menu: { position: 'absolute', right: spacing.s16 },
}));
