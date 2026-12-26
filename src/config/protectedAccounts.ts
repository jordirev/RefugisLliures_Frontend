/**
 * Comptes que no es poden eliminar (UID de Firebase): l'app no n'ensenya el botó. Ara, només el que va importar les fotos
 * de Pyrénées Refuges, perquè eliminar-lo les esborraria totes. Qui ho impedeix de debò és el servidor
 * (`PROTECTED_ACCOUNT_UIDS`, 403 `protected_account`): si canvia aquella llista, cal canviar aquesta.
 */
export const PROTECTED_ACCOUNT_UIDS: ReadonlySet<string> = new Set(['6QR3di2ZriYtmAabGqcYotJXts22']);
