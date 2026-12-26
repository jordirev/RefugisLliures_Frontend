/** Les línies d'un text, sense espais als extrems ni línies buides. */
export const linesOf = (text?: string | null) => (text ?? '').split('\n').map((line) => line.trim()).filter(Boolean);
