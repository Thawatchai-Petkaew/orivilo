/**
 * The one time bound of a read or a write of the limiter's and the spend cap's store. The time a
 * request has (`maxDuration`) is worked out from it, among others.
 */
export const STORE_TIMEOUT_MS = 2_000;
