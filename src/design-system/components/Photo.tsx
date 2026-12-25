import React, { useState } from 'react';
import { PixelRatio, type ImageStyle, type StyleProp } from 'react-native';
import { Image } from 'expo-image';

export interface PhotoFile { uri: string; cacheKey?: string }
/** Una foto del servidor: la miniatura, la completa per quan es veu gran i l'esborrany de mentre es carrega. */
export interface PhotoSource extends PhotoFile { large?: PhotoFile; blurhash?: string | null }

/** Costat llarg de les miniatures del servidor, i quant es poden estirar abans que es noti. */
const THUMB_EDGE = 400;
const STRETCH = 1.5;

interface PhotoProps { source: PhotoSource | number | null | undefined; style?: StyleProp<ImageStyle>; transition?: number; recyclingKey?: string; testID?: string; /** `contain` l'ensenya sencera, sense retallar-la. */ fit?: 'cover' | 'contain' }

/**
 * Foto que omple el seu lloc. Comença amb la miniatura i, si el lloc és massa gran per a ella, carrega la completa.
 * El `blurhash` va a `placeholder`: dins de `source`, expo-image descodifica la foto a 16 × 16 píxels.
 */
export function Photo({ source, style, transition = 150, recyclingKey, testID, fit = 'cover' }: PhotoProps) {
  const [edge, setEdge] = useState(0);
  const photo = typeof source === 'object' ? source : null;
  const isLarge = edge * PixelRatio.get() > THUMB_EDGE * STRETCH;
  const { uri, cacheKey } = (isLarge && photo?.large) || photo || {};
  return (
    <Image
      testID={testID}
      source={photo ? { uri, cacheKey } : (source as number | null | undefined)}
      placeholder={photo?.blurhash ? { blurhash: photo.blurhash } : undefined}
      style={style}
      contentFit={fit}
      transition={transition}
      recyclingKey={recyclingKey}
      onLayout={({ nativeEvent: { layout } }) => setEdge(Math.max(layout.width, layout.height))}
    />
  );
}
