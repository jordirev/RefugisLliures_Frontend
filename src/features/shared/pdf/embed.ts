import { Platform } from 'react-native';
import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import { Image, type ImageSource } from 'expo-image';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import type { PdfFonts } from './page';

const FONTS = {
  400: require('@expo-google-fonts/hanken-grotesk/400Regular/HankenGrotesk_400Regular.ttf'),
  500: require('@expo-google-fonts/hanken-grotesk/500Medium/HankenGrotesk_500Medium.ttf'),
  600: require('@expo-google-fonts/hanken-grotesk/600SemiBold/HankenGrotesk_600SemiBold.ttf'),
  700: require('@expo-google-fonts/hanken-grotesk/700Bold/HankenGrotesk_700Bold.ttf'),
} as const;

async function embed(source: ImageSource | number, maxWidth: number, format: SaveFormat): Promise<string> {
  if (Platform.OS === 'web') return typeof source === 'number' ? new URL(Asset.fromModule(source).uri, window.location.href).href : source.uri ?? '';
  const image = await Image.loadAsync(source, { maxWidth });
  const rendered = await ImageManipulator.manipulate(image).renderAsync();
  const { base64 } = await rendered.saveAsync({ base64: true, compress: 0.8, format });
  return base64 ? `data:image/${format === SaveFormat.PNG ? 'png' : 'jpeg'};base64,${base64}` : '';
}

export const embedPhoto = (source: ImageSource | number, maxWidth: number) => embed(source, maxWidth, SaveFormat.JPEG).catch(() => '');
export const embedDrawing = (source: ImageSource | number, maxWidth: number) => embed(source, maxWidth, SaveFormat.PNG).catch(() => '');

async function embedFont(module: number): Promise<string> {
  const asset = Asset.fromModule(module);
  if (Platform.OS === 'web') return new URL(asset.uri, window.location.href).href;
  try {
    const { localUri } = await asset.downloadAsync();
    return localUri ? `data:font/ttf;base64,${await new File(localUri).base64()}` : '';
  } catch {
    return '';
  }
}

export async function embedFonts(): Promise<PdfFonts> {
  const [regular, medium, semibold, bold] = await Promise.all([FONTS[400], FONTS[500], FONTS[600], FONTS[700]].map(embedFont));
  return { 400: regular, 500: medium, 600: semibold, 700: bold };
}
