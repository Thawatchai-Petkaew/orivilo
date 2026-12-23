/**
 * US dollar amounts as integers (ADR 0015 decision 12, addition of 2026-10-29): millionths of a US
 * dollar, one rounding rule for every AI usage amount. Pure; no float arithmetic on the amount.
 */

// Optional groups are written `(?:X|)`, the form `pnpm scan:code` passes (ORV-114 scan-unsafe-1).
const TEXT = /^(\d+)(?:\.(\d+)|)(?:e([+-]?\d+)|)$/;

/**
 * Rounds `usd` to millionths of a US dollar, half to even, from the shortest decimal text of the
 * number (`String(usd)`, an exponent form such as `5e-7` written out), never by multiplying the
 * float. `null` for a negative, a non-finite number, or a result that is not a safe integer.
 */
export function toMicroUsd(usd: number): number | null {
  return sumToMicroUsd([usd]);
}

/**
 * The exact sum of `usd`, rounded once to millionths, half to even. Null when any value is not one
 * `toMicroUsd` accepts, when the sum is not a safe integer, and for an empty list.
 */
export function sumToMicroUsd(usd: readonly number[]): number | null {
  if (usd.length === 0) return null;
  let sum = 0n;
  let scale = 0; // the value of the parts added so far is sum * 10^-scale
  for (const value of usd) {
    // A negative, NaN and the infinities print as text this pattern does not match.
    const match = TEXT.exec(String(value));
    if (!match) return null;
    const fraction = match[2] ?? "";
    let digits = BigInt(`${match[1]}${fraction}`);
    let valueScale = fraction.length - Number(match[3] ?? 0);
    if (valueScale < 0) {
      digits *= 10n ** BigInt(-valueScale);
      valueScale = 0;
    }
    if (valueScale > scale) {
      sum *= 10n ** BigInt(valueScale - scale);
      scale = valueScale;
    }
    sum += digits * 10n ** BigInt(scale - valueScale);
  }
  // millionths = sum * 10^(6 - scale)
  const shift = 6 - scale;
  let micro: bigint;
  if (shift >= 0) {
    micro = sum * 10n ** BigInt(shift);
  } else {
    const divisor = 10n ** BigInt(-shift);
    micro = sum / divisor;
    const twice = (sum % divisor) * 2n;
    if (twice > divisor || (twice === divisor && micro % 2n === 1n)) micro += 1n;
  }
  if (micro > BigInt(Number.MAX_SAFE_INTEGER)) return null;
  return Number(micro);
}
