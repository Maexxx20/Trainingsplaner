/** Alphabet ohne verwechselbare Zeichen (0/O, 1/I/L), wie generate_code() in der Datenbank */
export const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function randomCode(length: number): string {
  let out = "";
  for (let i = 0; i < length; i++) out += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  return out;
}

/** Leerzeichen und Bindestriche entfernen, Grossbuchstaben */
export function normalizeCode(code: string): string {
  return code.replace(/[\s-]/g, "").toUpperCase();
}
