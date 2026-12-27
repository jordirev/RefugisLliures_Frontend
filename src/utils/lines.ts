export const linesOf = (text?: string | null) => (text ?? '').split('\n').map((line) => line.trim()).filter(Boolean);
