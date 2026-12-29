import { useMemo } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useDeleteRenovation, useFinishRenovation, useJoinRenovation, useLeaveRenovation, useRenovation, useRenovations } from '../../hooks/useRenovationsQuery';
import { useTranslation } from '../../hooks/useTranslation';
import { useKnownRefuge } from '../shared/useKnownRefuge';
import { cancelledId } from '../shared/useOpenRenovations';
import { removalSent, sendRemovalNow, useUndoableRemoval } from '../shared/useUndoableRemoval';
import { placeIn, useRenovationPeople } from './useRenovationPeople';
import { peopleOf } from './renovationView';

export function useRenovationDetail(id: string) {
  const { t } = useTranslation();
  const { firebaseUser } = useAuth();
  const uid = firebaseUser?.uid;
  const { data: list } = useRenovations();
  const query = useRenovation(id);
  const renovation = query.data ?? list?.find((item) => item.id === id) ?? null;
  const { refuge } = useKnownRefuge(renovation?.refuge_id, { summary: true });
  const { remove, restore } = useUndoableRemoval();
  const { mutateAsync: joinRenovation } = useJoinRenovation();
  const { mutateAsync: removeParticipant } = useLeaveRenovation();
  const { mutateAsync: deleteRenovation } = useDeleteRenovation();
  const { mutateAsync: finishRenovation } = useFinishRenovation();
  const peopleIn = useRenovationPeople();
  const people = useMemo(() => (renovation ? peopleIn(renovation) : []), [peopleIn, renovation]);
  const role: 'organiser' | 'participant' | 'visitor' = renovation?.creator_uid === uid ? 'organiser' : uid && people.includes(uid) ? 'participant' : 'visitor';
  const removePerson = (person: string, text: string) => remove(placeIn(id, person), text, () => removeParticipant({ renovationId: id, participantUid: person }));
  const sendKicks = () => Promise.all((renovation ? peopleOf(renovation) : []).map((person) => sendRemovalNow(placeIn(id, person))));
  const join = async () => {
    const place = placeIn(id, uid!);
    if (restore(place)) return;
    const stillIn = !(await removalSent(place));
    if (!stillIn) await joinRenovation(id);
  };
  return {
    renovation, refuge, people, role, uid,
    isError: query.isError && !renovation,
    retry: query.refetch,
    join,
    leave: () => removePerson(uid!, t('reform.left')),
    finish: async () => {
      await sendKicks();
      await finishRenovation(id);
    },
    cancel: () => remove(cancelledId(id), t('reform.cancelled'), async () => {
      await sendKicks();
      await deleteRenovation({ id, refugeId: renovation!.refuge_id });
    }),
    removePerson,
  };
}
