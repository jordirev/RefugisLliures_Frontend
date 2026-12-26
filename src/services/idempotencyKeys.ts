/**
 * Clau d'idempotència: identifica cada enviament que crea alguna cosa, perquè el servidor pugui ignorar els repetits.
 *
 * Si la connexió cau després d'enviar, no se sap si ha arribat. Mentre quedi el dubte, tornar a enviar el mateix
 * (qui prem un altre cop, o la bústia de sortida) porta la mateixa clau, també després de tancar l'app.
 * Quan el servidor respon, s'oblida: escriure expressament el mateix dues vegades són dos enviaments.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE = '@refugis_idempotency';
const KEPT_MS = 7 * 24 * 60 * 60 * 1000;
interface Unanswered { key: string; at: number }

let unanswered: Record<string, Unanswered> | undefined;
let made = 0;

const load = async () => {
  if (unanswered) return unanswered;
  let stored: Record<string, Unanswered> = {};
  try {
    stored = JSON.parse((await AsyncStorage.getItem(STORAGE)) ?? '{}') ?? {};
  } catch {
    // Sense el que hi havia desat, cada enviament comença amb una clau nova
  }
  // Dos enviaments alhora la poden llegir tots dos: es queda la primera
  unanswered ??= stored;
  return unanswered;
};
const save = () => AsyncStorage.setItem(STORAGE, JSON.stringify(unanswered)).catch(() => undefined);

/** Empremta curta (cyrb53): al telèfon no s'hi desa el text que s'envia. */
const fingerprint = (text: string) => {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    a = Math.imul(a ^ code, 2654435761);
    b = Math.imul(b ^ code, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
};

/** Un 5xx pot arribar quan el servidor ja ho ha desat: el dubte continua. */
const isAnswer = (status: number) => status < 500 && status !== 408;

export const idempotencyKeys = {
  /** La clau d'aquest enviament. Es desa abans d'enviar-lo, per si l'app es tanca a mitges. */
  async take(url: string, body: unknown) {
    const all = await load();
    const print = fingerprint(`${url} ${typeof body === 'string' ? body : ''}`);
    const now = Date.now();
    Object.keys(all).forEach((id) => { if (now - all[id].at > KEPT_MS) delete all[id]; });
    if (!all[print]) {
      made += 1;
      all[print] = { key: `${print}-${now.toString(36)}-${made}`, at: now };
      await save();
    }
    const { key } = all[print];
    return {
      key,
      /** Amb una resposta clara, la clau ja ha fet la feina. */
      settle: async (status: number) => {
        if (!isAnswer(status) || all[print]?.key !== key) return;
        delete all[print];
        await save();
      },
    };
  },
};
