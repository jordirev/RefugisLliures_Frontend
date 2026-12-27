import { EMPTY_DRAFT, type RefugeForm } from './refugeDraft';

const NOTHING: RefugeForm = { draft: EMPTY_DRAFT, comment: '', approximate: false, approximateAltitude: false, dismissedIds: [] };

let saved = NOTHING;
export const savedRefugeDraft = () => saved;
export const keepRefugeDraft = (next: RefugeForm): RefugeForm => (saved = next);
export const forgetRefugeDraft = () => {
  saved = NOTHING;
};
