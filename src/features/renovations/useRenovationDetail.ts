import { useMemo } from 'react';
import { useSnackbar } from '../../design-system';
import { useAuth } from '../../contexts/AuthContext';
import { useDeleteRenovation, useJoinRenovation, useLeaveRenovation, useRenovation, useRenovations } from '../../hooks/useRenovationsQuery';
import { useTranslation } from '../../hooks/useTranslation';
import { useKnownRefuge } from '../shared/useKnownRefuge';
import { useUndoableRemoval } from '../shared/useUndoableRemoval';
import { placeIn, useRenovationPeople } from './useRenovationPeople';

export function useRenovationDetail(id: string) {
  const { t } = useTranslation();
  const { hide } = useSnackbar();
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
  const peopleIn = useRenovationPeople();
  const people = useMemo(() => (renovation ? peopleIn(renovation) : []), [peopleIn, renovation]);
  const role: 'organiser' | 'participant' | 'visitor' = renovation?.creator_uid === uid ? 'organiser' : uid && people.includes(uid) ? 'participant' : 'visitor';
  const removePerson = (person: string, text: string) => remove(placeIn(id, person), text, () => removeParticipant({ renovationId: id, participantUid: person }));
  const join = async () => {
    if (restore(placeIn(id, uid!))) hide();
    else await joinRenovation(id);
  };
  return {
    renovation, refuge, people, role, uid,
    isError: query.isError && !renovation,
    retry: query.refetch,
    join,
    leave: () => removePerson(uid!, t('reform.left')),
    cancel: () => deleteRenovation({ id: renovation!.id, refugeId: renovation!.refuge_id }),
    removePerson,
  };
}
