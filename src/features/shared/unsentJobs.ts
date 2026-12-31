import type { RootStackParamList } from '../../shell/navigation/types';
import type { OutboxJob } from './outbox';

export function kindKey(job: OutboxJob) {
  if (job.kind === 'favourite' && !job.on) return 'unfavourite';
  if (job.kind === 'visited' && !job.date) return 'unvisited';
  return job.kind;
}

type PlaceName = 'Refuge' | 'RefugeVisits' | 'Renovation' | 'MyProposals';
type Place = { [Name in PlaceName]: { name: Name; params: RootStackParamList[Name] } }[PlaceName];

export function placeOfUnsent(job: OutboxJob): Place {
  switch (job.kind) {
    case 'doubt':
    case 'answer':
      return { name: 'Refuge', params: { id: job.refugeId, section: 'doubts' } };
    case 'experience':
      return { name: 'Refuge', params: { id: job.refugeId, section: 'experiences' } };
    case 'media':
      if (job.renovationId) return { name: 'Renovation', params: { id: job.renovationId } };
      return { name: 'Refuge', params: { id: job.refugeId, section: job.experienceId ? 'experiences' : 'photos' } };
    case 'visit':
      return { name: 'RefugeVisits', params: { id: job.refugeId, date: job.date } };
    case 'visited':
    case 'favourite':
      return { name: 'Refuge', params: { id: job.refugeId } };
    case 'correction':
    case 'refuge':
      return { name: 'MyProposals', params: undefined };
  }
}
