import { EMPTY_DRAFT, type RefugeForm } from './refugeDraft';

const NOTHING: RefugeForm = { draft: EMPTY_DRAFT, comment: '', approximate: false, approximateAltitude: false, dismissedIds: [] };

// Sortir a mig fer no ha de costar tornar a escriure-ho: es guarda fins que s'envia, es canvia de compte o es tanca l'app
let saved = NOTHING;
export const savedRefugeDraft = () => saved;
export const keepRefugeDraft = (next: RefugeForm): RefugeForm => (saved = next);
export const forgetRefugeDraft = () => {
  saved = NOTHING;
};
