let rejectedToken: string | null = null;

export const rejectedSession = {
  mark: (token: string) => { rejectedToken = token; },
  clear: () => { rejectedToken = null; },
  isRejected: (token: string | null | undefined) => !!token && token === rejectedToken,
  any: () => rejectedToken !== null,
};
