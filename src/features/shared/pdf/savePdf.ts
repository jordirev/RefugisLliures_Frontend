import { Platform } from 'react-native';
import { File } from 'expo-file-system';
import { fileNameOf, saveFile } from '../saveFile';

/** A4 en punts, que és com ho demana la impressió. */
const PAGE = { width: 595, height: 842 };

export async function savePdf(name: string, html: string): Promise<boolean> {
  if (Platform.OS === 'web') return saveFile(fileNameOf(name, 'html'), 'text/html', html);
  // Es carrega aquí i no a dalt: una app compilada abans d'afegir-hi `expo-print` petaria en obrir-se
  const { printToFileAsync } = require('expo-print') as typeof import('expo-print');
  const { uri } = await printToFileAsync({ html, ...PAGE });
  const file = new File(uri);
  try {
    return await saveFile(fileNameOf(name, 'pdf'), 'application/pdf', await file.bytes());
  } finally {
    file.delete();
  }
}
