/** Imatges i lletres del full, escrites a dins del mateix HTML: la impressió no té accés als fitxers de l'app. */
import { Platform } from 'react-native';
import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import { Image, type ImageSource } from 'expo-image';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

/** Passa per la memòria d'`expo-image`: una foto ja vista no es torna a baixar i surt sense connexió. */
async function embed(source: ImageSource | number, maxWidth: number, format: SaveFormat): Promise<string> {
  if (Platform.OS === 'web') return typeof source === 'number' ? new URL(Asset.fromModule(source).uri, window.location.href).href : source.uri ?? '';
  const image = await Image.loadAsync(source, { maxWidth });
  const rendered = await ImageManipulator.manipulate(image).renderAsync();
  const { base64 } = await rendered.saveAsync({ base64: true, compress: 0.8, format });
  return base64 ? `data:image/${format === SaveFormat.PNG ? 'png' : 'jpeg'};base64,${base64}` : '';
}

/** Cadena buida si no es pot carregar: una foto que falla no ha de deixar sense full. */
export const embedPhoto = (source: ImageSource | number, maxWidth: number) => embed(source, maxWidth, SaveFormat.JPEG).catch(() => '');
export const embedDrawing = (source: ImageSource | number, maxWidth: number) => embed(source, maxWidth, SaveFormat.PNG).catch(() => '');

export async function embedFont(module: number): Promise<string> {
  const asset = Asset.fromModule(module);
  if (Platform.OS === 'web') return new URL(asset.uri, window.location.href).href;
  try {
    const { localUri } = await asset.downloadAsync();
    return localUri ? `data:font/ttf;base64,${await new File(localUri).base64()}` : '';
  } catch {
    return '';
  }
}
