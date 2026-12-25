import { Platform } from 'react-native';
import { File } from 'expo-file-system';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useSnackbar } from '../../../design-system';
import { queryKeys } from '../../../config/queryClient';
import { doubtsKey } from '../../../hooks/useDoubtsQuery';
import { useTranslation } from '../../../hooks/useTranslation';
import type { Location } from '../../../models';
import { doubtRepository, experienceRepository, mediaRepository, userRepository } from '../../../repositories';
import { toISODate } from '../../../utils/dates';
import { tilesAround } from '../../shared/mapTiles';
import { coverOf, fullSource, isVideo } from '../../shared/refugeView';
import { fileNameOf, saveFile } from '../../shared/saveFile';
import { useHiddenIds } from '../../shared/useUndoableRemoval';
import { photoDate } from '../photoGroups';
import { MAP, PAGE, refugeSheetHtml } from './refugeSheetHtml';
import { embedDrawing, embedFont, embedPhoto } from './sheetImages';

/** Amb més, el fitxer es faria massa gran per enviar-lo o obrir-lo al mòbil. */
const MAX_PHOTOS = 9;
const FONTS = {
  400: require('@expo-google-fonts/hanken-grotesk/400Regular/HankenGrotesk_400Regular.ttf'),
  500: require('@expo-google-fonts/hanken-grotesk/500Medium/HankenGrotesk_500Medium.ttf'),
  600: require('@expo-google-fonts/hanken-grotesk/600SemiBold/HankenGrotesk_600SemiBold.ttf'),
  700: require('@expo-google-fonts/hanken-grotesk/700Bold/HankenGrotesk_700Bold.ttf'),
} as const;
const LOGO = require('../../../assets/images/logo-white.png');

/** Fer el PDF d'un refugi amb tot el que se'n sap i desar-lo on digui l'usuari. */
export function useRefugePdf(refuge: Location) {
  const { t, i18n } = useTranslation();
  const { show } = useSnackbar();
  const client = useQueryClient();
  const hidden = useHiddenIds();
  const { id } = refuge;

  const make = async () => {
    // Si falta el que ha explicat la gent no es fa: un full a mitges semblaria sencer
    const [experiences, doubts, media] = await Promise.all([
      client.fetchQuery({ queryKey: queryKeys.refugeExperiences(id), queryFn: () => experienceRepository.listByRefuge(id) }),
      client.fetchQuery({ queryKey: doubtsKey(id), queryFn: () => doubtRepository.listByRefuge(id) }),
      client.fetchQuery({ queryKey: queryKeys.refugeMedia(id), queryFn: () => mediaRepository.listByRefuge(id) }),
    ]);
    const all = media.filter((item) => !isVideo(item) && !hidden.has(item.key)).sort((a, b) => photoDate(b).localeCompare(photoDate(a)));
    const newest = all.slice(0, MAX_PHOTOS);
    const authors = new Set([...experiences, ...doubts, ...doubts.flatMap((doubt) => doubt.answers ?? []), ...newest].map((item) => item.creator_uid).filter(Boolean));
    const names: Record<string, string> = {};
    const [cover, logo, photos, tiles, fonts] = await Promise.all([
      all.length ? embedPhoto(fullSource(all.find((item) => item.url === refuge.images_metadata?.[0]?.url) ?? all[0]), 1200) : embedPhoto(coverOf({ type: refuge.type }) as number, 1200),
      embedDrawing(LOGO, 600),
      Promise.all(newest.map(async (item) => ({ media: item, src: await embedPhoto(fullSource(item), 700) }))),
      Promise.all(tilesAround(refuge.coord.lat, refuge.coord.long, MAP.width, MAP.height).map(async ({ url, left, top }) => ({ left, top, src: await embedPhoto({ uri: url }, 256) }))),
      Promise.all(([400, 500, 600, 700] as const).map(async (weight) => [weight, await embedFont(FONTS[weight])] as const)),
      // Un nom que no arriba surt com a anònim, igual que un compte esborrat
      ...[...authors].map(async (uid) => {
        const user = await client.fetchQuery({ queryKey: queryKeys.user(uid), queryFn: () => userRepository.getById(uid) }).catch(() => null);
        if (user?.username) names[uid] = user.username;
      }),
    ]);
    const html = refugeSheetHtml({
      refuge, experiences, doubts, names,
      photos: photos.filter(({ src }) => src),
      photoCount: all.length,
      // Un mapa amb forats enganya: o hi són totes les peces o no hi surt
      images: { cover, logo, tiles: tiles.every(({ src }) => src) ? tiles : [] },
      fonts: Object.fromEntries(fonts) as Record<keyof typeof FONTS, string>,
      today: toISODate(new Date()),
    }, t, i18n.language);
    // El web només és per provar l'app: hi surt el full en HTML, que el navegador ja sap imprimir
    if (Platform.OS === 'web') return saveFile(fileNameOf(refuge.name, 'html'), 'text/html', html);
    // Es carrega aquí i no a dalt: una app compilada abans d'afegir-hi `expo-print` petaria en obrir-se
    const { printToFileAsync } = require('expo-print') as typeof import('expo-print');
    const { uri } = await printToFileAsync({ html, ...PAGE });
    const file = new File(uri);
    try {
      return await saveFile(fileNameOf(refuge.name, 'pdf'), 'application/pdf', await file.bytes());
    } finally {
      file.delete();
    }
  };
  const { mutate, isPending } = useMutation({
    mutationFn: make,
    onSuccess: (saved) => saved && show(t('refugePage.fileSaved')),
    onError: () => show(t('pdf.failed'), undefined, 'warning'),
  });
  return { isMaking: isPending, make: () => { if (!isPending) mutate(); } };
}
