import { useMemo } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useDeleteRenovation, useJoinRenovation, useLeaveRenovation, useRenovation, useRenovations } from '../../hooks/useRenovationsQuery';
import { useKnownRefuge } from '../shared/useKnownRefuge';
import { useUndoableRemoval } from '../shared/useUndoableRemoval';
import { peopleOf } from './renovationView';

/** Façana d'una reforma: les dades, quin paper hi tinc i el que hi puc fer. */
export function useRenovationDetail(id: string) {
  const { firebaseUser } = useAuth();
  const uid = firebaseUser?.uid;
  const { data: list } = useRenovations();
  const query = useRenovation(id);
  const renovation = query.data ?? list?.find((item) => item.id === id) ?? null;
  const { refuge } = useKnownRefuge(renovation?.refuge_id, { summary: true });
  const { hidden, remove } = useUndoableRemoval();
  const { mutateAsync: joinRenovation } = useJoinRenovation();
  const { mutateAsync: removeParticipant } = useLeaveRenovation();
  const { mutateAsync: deleteRenovation } = useDeleteRenovation();
  const people = useMemo(() => (renovation ? peopleOf(renovation).filter((person) => !hidden.has(`${id}:${person}`)) : []), [hidden, id, renovation]);
  const role: 'organiser' | 'participant' | 'visitor' = renovation?.creator_uid === uid ? 'organiser' : uid && people.includes(uid) ? 'participant' : 'visitor';
  return {
    renovation, refuge, people, role, uid,
    isError: query.isError && !renovation,
    retry: query.refetch,
    join: () => joinRenovation(id),
    leave: () => removeParticipant({ renovationId: id, participantUid: uid! }),
    cancel: () => deleteRenovation({ id, refugeId: renovation?.refuge_id }),
    removePerson: (person: string, text: string) => remove(`${id}:${person}`, text, () => removeParticipant({ renovationId: id, participantUid: person })),
  };
}
