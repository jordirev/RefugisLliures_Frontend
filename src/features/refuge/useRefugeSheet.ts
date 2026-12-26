import { useMemo } from 'react';
import { useExperiences } from '../../hooks/useExperiencesQuery';
import { useRefugeVisits } from '../../hooks/useRefugeVisitsQuery';
import { useRefugeMedia } from '../../hooks/useRefugeMediaQuery';
import { toISODate, weekOf } from '../../utils/dates';
import type { ImageMetadata } from '../../models';
import { useKnownRefuge } from '../shared/useKnownRefuge';
import { useHiddenIds } from '../shared/useUndoableRemoval';
import { photoDate } from './photoGroups';

const newestFirst = (a: ImageMetadata, b: ImageMetadata) => photoDate(b).localeCompare(photoDate(a));
export function useRefugePhotos(id: string) {
  const query = useRefugeMedia(id);
  const hidden = useHiddenIds();
  const photos = useMemo(() => (query.data ?? []).filter(({ key }) => !hidden.has(key)).sort(newestFirst), [hidden, query.data]);
  return { ...query, photos };
}

/** Façana de la fitxa: ajunta refugi, experiències, fotos i gent apuntada. */
export function useRefugeSheet(id: string) {
  const known = useKnownRefuge(id);
  const { data: experiences } = useExperiences(id);
  const { photos, isPending: photosPending, isLoading: photosLoading } = useRefugePhotos(id);
  const { data: visits } = useRefugeVisits(id);
  const people = useMemo(() => Object.fromEntries((visits ?? []).map((visit) => [visit.date.slice(0, 10), visit.total_visitors])), [visits]);
  const today = toISODate(new Date());
  const week = useMemo(() => weekOf(today).map((date) => ({ date, people: people[date] ?? 0 })), [people, today]);
  const lastExperience = useMemo(() => (experiences ?? []).map((item) => item.visited_on ?? item.modified_at).sort((a, b) => a.localeCompare(b)).at(-1) ?? null, [experiences]);
  return { ...known, today, week, photos, photosReady: !photosPending, photosLoading, experienceCount: experiences?.length ?? null, lastExperience };
}
