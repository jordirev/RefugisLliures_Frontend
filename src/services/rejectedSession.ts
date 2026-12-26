/**
 * Recorda si el servidor rebutja la sessió fins i tot amb el token acabat de renovar.
 * En aquest cas tornar-ho a demanar no serveix de res: només s'hi torna quan canvia el token.
 */
let rejectedToken: string | null = null;

export const rejectedSession = {
  mark: (token: string) => { rejectedToken = token; },
  clear: () => { rejectedToken = null; },
  isRejected: (token: string | null | undefined) => !!token && token === rejectedToken,
  any: () => rejectedToken !== null,
};
