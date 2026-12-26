/**
 * Missatges d'UI per als errors estructurats del backend en escriure contingut
 * (visites, reformes, dubtes). Es decideix sempre pel `code` de l'`ApiError`,
 * mai pel text del missatge (docs/GOTCHAS.md, gotchas 7 i 37).
 */

type Translate = (key: string, options?: any) => string;

const CODE_TO_KEY: Record<string, string> = {
  user_blocked: 'contentErrors.userBlocked',
  age_not_confirmed: 'contentErrors.ageNotConfirmed',
  not_owner: 'contentErrors.notOwner',
  expelled: 'contentErrors.expelled',
  rate_limited: 'contentErrors.rateLimited',
  temporarily_blocked: 'contentErrors.temporarilyBlocked',
  app_check_failed: 'contentErrors.appCheckFailed',
  no_space: 'media.errors.noSpace',
};

/**
 * El que es diu quan un enviament falla: el text del codi, si es coneix; si no, el missatge de l'error.
 *
 * @param extraKeys - Claus addicionals per codi (p. ex. `{ not_found: 'x.y' }`)
 */
export function submitErrorText(error: any, t: Translate, extraKeys: Record<string, string> = {}): string {
  const key = typeof error?.code === 'string' ? extraKeys[error.code] || CODE_TO_KEY[error.code] : undefined;
  return key ? t(key) : error?.message || t('ds.submitFailed');
}
