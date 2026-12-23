/** Regles de nom i contrasenya, iguals al registre i en canviar-los. */
export const USERNAME_MIN = 2;
export const USERNAME_MAX = 20;

export type PasswordRule = 'length' | 'case' | 'number' | 'special';
const RULES: Record<PasswordRule, (password: string) => boolean> = {
  length: (password) => password.length >= 8,
  case: (password) => /[a-z]/.test(password) && /[A-Z]/.test(password),
  number: (password) => /[0-9]/.test(password),
  special: (password) => /[!@#$%^&*]/.test(password),
};
export const PASSWORD_RULES = Object.keys(RULES) as PasswordRule[];
export const passwordRulePasses = (rule: PasswordRule, password: string) => RULES[rule](password);
export const missingPasswordRules = (password: string) => PASSWORD_RULES.filter((rule) => !RULES[rule](password));
