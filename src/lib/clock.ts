/** clock.ts — rellotge injectable per poder mesurar durades reals als tests. */

/** Retorna el temps actual en mil·lisegons. */
export function nowMs(): number {
  return Date.now();
}
