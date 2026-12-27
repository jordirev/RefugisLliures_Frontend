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
  }
  unanswered ??= stored;
  return unanswered;
};
const save = () => AsyncStorage.setItem(STORAGE, JSON.stringify(unanswered)).catch(() => undefined);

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

const isAnswer = (status: number) => status < 500 && status !== 408;

export const idempotencyKeys = {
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
      settle: async (status: number) => {
        if (!isAnswer(status) || all[print]?.key !== key) return;
        delete all[print];
        await save();
      },
    };
  },
};
