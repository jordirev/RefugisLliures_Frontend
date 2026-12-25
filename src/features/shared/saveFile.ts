/** Desar un fitxer que ha fet l'app on digui l'usuari. */
import { Platform } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

export const fileNameOf = (name: string, format: string) => `${name.replace(/[\\/:*?"<>|]+/g, '_').replace(/\s+/g, '_').slice(0, 120)}.${format}`;

/** Android demana la carpeta, iOS obre el full de compartir i al web es baixa. Torna fals si es cancel·la. */
export async function saveFile(fileName: string, mime: string, content: string | Uint8Array<ArrayBuffer>): Promise<boolean> {
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([content], { type: `${mime};charset=utf-8` }));
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
    return true;
  }
  if (Platform.OS === 'android') {
    let directory: Directory;
    try {
      directory = await Directory.pickDirectoryAsync();
    } catch {
      return false;
    }
    await directory.createFile(fileName, mime).write(content);
    return true;
  }
  const file = new File(Paths.cache, fileName);
  file.create({ overwrite: true });
  await file.write(content);
  await Sharing.shareAsync(file.uri, { mimeType: mime });
  return true;
}
