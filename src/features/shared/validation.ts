import validator from 'validator';
import { isUnderMinAge, MIN_AGE, parseBirthDate } from '../../utils/ageUtils';
import { missingPasswordRules, USERNAME_MAX, USERNAME_MIN } from '../../utils/accountRules';

type Translate = (key: string, options?: Record<string, unknown>) => string;

export const emailError = (email: string, t: Translate) => (validator.isEmail(email.trim()) ? null : t('entry.errors.email'));

export function usernameError(username: string, t: Translate) {
  const { length } = username.trim();
  return length >= USERNAME_MIN && length <= USERNAME_MAX ? null : t('entry.signUp.usernameLength');
}

export function birthDateError(text: string, t: Translate) {
  const iso = parseBirthDate(text);
  if (!iso) return t('entry.errors.birthDate');
  return isUnderMinAge(iso) ? t('entry.errors.underage', { age: MIN_AGE }) : null;
}

export const newPasswordError = (password: string, t: Translate) => (missingPasswordRules(password).length ? t('entry.signUp.passwordMissing') : null);
