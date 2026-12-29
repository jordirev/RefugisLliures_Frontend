type Translate = (key: string, options?: any) => string;

export const CODE_TO_KEY: Record<string, string> = {
  user_blocked: 'contentErrors.userBlocked',
  age_not_confirmed: 'contentErrors.ageNotConfirmed',
  not_owner: 'contentErrors.notOwner',
  renovation_not_started: 'contentErrors.renovationNotStarted',
  renovation_finished: 'contentErrors.renovationFinished',
  expelled: 'contentErrors.expelled',
  rate_limited: 'contentErrors.rateLimited',
  temporarily_blocked: 'contentErrors.temporarilyBlocked',
  app_check_failed: 'contentErrors.appCheckFailed',
  no_space: 'media.errors.noSpace',
};

export function submitErrorText(error: any, t: Translate, extraKeys: Record<string, string> = {}): string {
  const key = typeof error?.code === 'string' ? extraKeys[error.code] || CODE_TO_KEY[error.code] : undefined;
  return key ? t(key) : error?.message || t('ds.submitFailed');
}
