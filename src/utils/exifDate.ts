type Exif = Record<string, unknown> | null | undefined;

const DATE = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}:\d{2}:\d{2})/;
const OFFSET = /^[+-]\d{2}:\d{2}$/;

/** Quan es va fer una foto, en ISO 8601, o `undefined` si no ho diu. Sense `OffsetTimeOriginal` és l'hora local de la càmera. */
export function takenAtOf(exif: Exif): string | undefined {
  for (const [value, offset] of [[exif?.DateTimeOriginal, exif?.OffsetTimeOriginal], [exif?.DateTime, undefined]]) {
    const [, year, month, day, time] = DATE.exec(String(value ?? '')) ?? [];
    const taken = `${year}-${month}-${day}T${time}`;
    // Una càmera sense l'hora posada escriu «0000:00:00 00:00:00»
    if (year && Number(year) > 0 && !Number.isNaN(Date.parse(taken))) return OFFSET.test(String(offset ?? '')) ? `${taken}${offset}` : taken;
  }
  return undefined;
}
