import React, { useState } from 'react';
import { PixelRatio, StyleSheet, View, type ImageStyle, type StyleProp, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';

export interface PhotoFile { uri: string; cacheKey?: string }
/** Una foto del servidor: la miniatura, la completa per quan es veu gran i l'esborrany de mentre es carrega. */
export interface PhotoSource extends PhotoFile { large?: PhotoFile; blurhash?: string | null }

/** Costat llarg de les miniatures del servidor, i quant es poden estirar abans que es noti. */
const THUMB_EDGE = 400;
const STRETCH = 1.5;

interface PhotoProps { source: PhotoSource | number | null | undefined; style?: StyleProp<ImageStyle>; transition?: number; recyclingKey?: string; /** Cert mentre se'n baixa alguna. Una il·lustració de l'app no compta. */ onLoading?: (loading: boolean) => void; testID?: string; /** `contain` l'ensenya sencera, sense retallar-la. */ fit?: 'cover' | 'contain' }

/**
 * Foto que omple el seu lloc. Comença amb la miniatura i, si el lloc és massa gran per a ella, hi posa la completa
 * a sobre quan la miniatura ja es veu: sovint ja és al telèfon, i no s'ha d'esperar davant d'un esborrany.
 * Són dues imatges: canviant la font d'una de sola, Android n'ensenya el fons un instant.
 * El `blurhash` va a `placeholder`: dins de `source`, expo-image descodifica la foto a 16 × 16 píxels.
 */
export function Photo({ source, style, transition = 150, recyclingKey, onLoading, testID, fit = 'cover' }: PhotoProps) {
  const [edge, setEdge] = useState(0);
  const [seen, setSeen] = useState<string>();
  const photo = typeof source === 'object' ? source : null;
  const large = edge * PixelRatio.get() > THUMB_EDGE * STRETCH ? photo?.large : undefined;
  return (
    <View testID={testID} style={[style as StyleProp<ViewStyle>, styles.frame]} onLayout={({ nativeEvent: { layout } }) => setEdge(Math.max(layout.width, layout.height))}>
      <Image
        testID={testID ? `${testID}-image` : undefined}
        source={photo ? { uri: photo.uri, cacheKey: photo.cacheKey } : (source as number | null | undefined)}
        placeholder={photo?.blurhash ? { blurhash: photo.blurhash } : undefined}
        placeholderContentFit="cover"
        style={styles.fill}
        contentFit={fit}
        transition={transition}
        recyclingKey={recyclingKey}
        onLoadStart={photo ? () => onLoading?.(true) : undefined}
        onLoadEnd={photo ? () => {
          setSeen(photo.uri);
          if (!large) onLoading?.(false);
        } : undefined}
      />
      {large && seen === photo?.uri ? (
        <Image testID={testID ? `${testID}-large` : undefined} source={{ uri: large.uri, cacheKey: large.cacheKey }} style={styles.fill} contentFit={fit} transition={transition} onLoadEnd={() => onLoading?.(false)} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ frame: { overflow: 'hidden' }, fill: { ...StyleSheet.absoluteFill } });
