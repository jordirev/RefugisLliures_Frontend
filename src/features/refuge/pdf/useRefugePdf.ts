import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useSnackbar } from '../../../design-system';
import { queryKeys } from '../../../config/queryClient';
import { doubtsKey } from '../../../hooks/useDoubtsQuery';
import { useTranslation } from '../../../hooks/useTranslation';
import type { Location } from '../../../models';
import { doubtRepository, experienceRepository, mediaRepository, userRepository } from '../../../repositories';
import { toISODate } from '../../../utils/dates';
import { tilesAround } from '../../shared/mapTiles';
import { coverOf, fullSource, isHidden, isVideo } from '../../shared/refugeView';
import { embedDrawing, embedFonts, embedPhoto } from '../../shared/pdf/embed';
import { savePdf } from '../../shared/pdf/savePdf';
import { useHiddenIds } from '../../shared/useUndoableRemoval';
import { photoDate } from '../../shared/photoGroups';
import { MAP, refugeSheetHtml } from './refugeSheetHtml';

const MAX_PHOTOS = 9;
const LOGO = require('../../../assets/images/logo-white.png');

export function useRefugePdf(refuge: Location) {
  const { t, i18n } = useTranslation();
  const { show } = useSnackbar();
  const client = useQueryClient();
  const hidden = useHiddenIds();
  const { id } = refuge;

  const make = async () => {
    const [experiences, doubts, media] = await Promise.all([
      client.fetchQuery({ queryKey: queryKeys.refugeExperiences(id), queryFn: () => experienceRepository.listByRefuge(id) }),
      client.fetchQuery({ queryKey: doubtsKey(id), queryFn: () => doubtRepository.listByRefuge(id) }),
      client.fetchQuery({ queryKey: queryKeys.refugeMedia(id), queryFn: () => mediaRepository.listByRefuge(id) }),
    ]);
    const all = media.filter((item) => !isVideo(item) && !isHidden(item, hidden)).sort((a, b) => photoDate(b).localeCompare(photoDate(a)));
    const newest = all.slice(0, MAX_PHOTOS);
    const authors = new Set([...experiences, ...doubts, ...doubts.flatMap((doubt) => doubt.answers ?? []), ...newest].map((item) => item.creator_uid).filter(Boolean));
    const names: Record<string, string> = {};
    const [cover, logo, photos, tiles, fonts] = await Promise.all([
      all.length ? embedPhoto(fullSource(all.find((item) => item.url === refuge.images_metadata?.[0]?.url) ?? all[0]), 1200) : embedPhoto(coverOf({ type: refuge.type }) as number, 1200),
      embedDrawing(LOGO, 600),
      Promise.all(newest.map(async (item) => ({ media: item, src: await embedPhoto(fullSource(item), 700) }))),
      Promise.all(tilesAround(refuge.coord.lat, refuge.coord.long, MAP.width, MAP.height).map(async ({ url, left, top }) => ({ left, top, src: await embedPhoto({ uri: url }, 256) }))),
      embedFonts(),
      ...[...authors].map(async (uid) => {
        const user = await client.fetchQuery({ queryKey: queryKeys.user(uid), queryFn: () => userRepository.getById(uid) }).catch(() => null);
        if (user?.username) names[uid] = user.username;
      }),
    ]);
    const html = refugeSheetHtml({
      refuge, experiences, doubts, names,
      photos: photos.filter(({ src }) => src),
      photoCount: all.length,
      images: { cover, logo, tiles: tiles.every(({ src }) => src) ? tiles : [] },
      fonts,
      today: toISODate(new Date()),
    }, t, i18n.language);
    return savePdf(refuge.name, html);
  };
  const { mutate, isPending } = useMutation({
    mutationFn: make,
    onSuccess: (saved) => saved && show(t('refugePage.fileSaved')),
    onError: () => show(t('pdf.failed'), undefined, 'warning'),
  });
  return { isMaking: isPending, make: () => { if (!isPending) mutate(); } };
}
