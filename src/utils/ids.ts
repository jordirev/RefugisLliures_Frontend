/** Els ids del servidor i de Firebase només porten aquests caràcters: res que pugui canviar una adreça. */
const ID = /^[A-Za-z0-9_-]{1,128}$/;

export const isSafeId = (value: unknown): value is string => typeof value === 'string' && ID.test(value);
