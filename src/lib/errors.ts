import { CombinedGraphQLErrors } from '@apollo/client/errors';
import { ERROR_CODES, type ErrorCode } from './errorCodes';

export type { ErrorCode };
export type ClientErrorCode = ErrorCode | 'NETWORK' | 'UNKNOWN';

/** Error names that mean "the request did not complete", whatever the transport. */
const NETWORK_ERROR_NAMES = new Set([
  'MockNetworkTimeoutError',
  'AbortError',
  'TimeoutError',
  'ServerError',
  'ServerParseError',
]);

export function getErrorCode(error: unknown): ClientErrorCode {
  if (CombinedGraphQLErrors.is(error)) {
    for (const e of error.errors) {
      const code = e.extensions?.code;
      if (typeof code === 'string' && (ERROR_CODES as readonly string[]).includes(code)) {
        return code as ErrorCode;
      }
    }
    return 'UNKNOWN';
  }
  if (error instanceof TypeError) return 'NETWORK'; // fetch() network failure
  // DOMException (AbortError / TimeoutError) is not an `Error` subclass everywhere.
  if (typeof error === 'object' && error !== null && 'name' in error) {
    const { name } = error as { name: unknown };
    if (typeof name === 'string' && NETWORK_ERROR_NAMES.has(name)) return 'NETWORK';
  }
  return 'UNKNOWN';
}

/**
 * Codes that prove the server looked at the request and refused it, so nothing was
 * written. Anything else (NETWORK, INTERNAL, UNKNOWN) leaves the outcome of a write
 * unknown: the server may have committed before failing or before we heard back.
 */
const DEFINITIVE_REJECTIONS: ReadonlySet<ClientErrorCode> = new Set<ClientErrorCode>([
  'FORBIDDEN',
  'INVALID_STATE',
  'NOT_FOUND',
  'CONFLICT',
]);

export function isDefinitiveRejection(code: ClientErrorCode): boolean {
  return DEFINITIVE_REJECTIONS.has(code);
}

const MESSAGES: Record<ClientErrorCode, string> = {
  FORBIDDEN: 'You no longer have permission to do this. Your access may have changed.',
  INVALID_STATE: "This item can't be published until processing completes.",
  CONFLICT: 'This item was changed elsewhere. Reload to see the latest version.',
  NOT_FOUND: 'This item could not be found. It may have been removed.',
  INTERNAL: 'Something went wrong on our side. Please try again.',
  NETWORK: "We couldn't confirm the result. Check the item's status before retrying.",
  UNKNOWN: 'Something unexpected happened. Please try again.',
};

export function errorMessage(code: ClientErrorCode): string {
  return MESSAGES[code];
}
