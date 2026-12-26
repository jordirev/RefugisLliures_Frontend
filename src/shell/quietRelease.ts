/**
 * L'app publicada no escriu res al registre del telèfon: hi quedarien ids, correus i respostes del servidor
 * a l'abast de qui el connecti per cable o rebi un informe d'errors. S'importa abans que res.
 */
if (!__DEV__) {
  for (const method of ['log', 'info', 'debug', 'warn', 'error', 'trace'] as const) console[method] = () => undefined;
}

export {};
