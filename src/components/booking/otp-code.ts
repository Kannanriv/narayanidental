export const CODE_LENGTH = 6;

/** First 6 digits of whatever was typed or pasted ("Your code is 123 456" → "123456"). */
export function extractCode(text: string): string {
  return text.replace(/\D/g, "").slice(0, CODE_LENGTH);
}

/**
 * The code after box `index` gets `digit`. Codes are typed left to right, so a digit past the end
 * is appended, and clearing a box drops it and everything after it.
 */
export function setDigit(code: string, index: number, digit: string): string {
  if (digit === "") return code.slice(0, index);
  if (!/^\d$/.test(digit)) return code;
  if (index >= code.length) return (code + digit).slice(0, CODE_LENGTH);
  return code.slice(0, index) + digit + code.slice(index + 1);
}
