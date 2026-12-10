import { CombinedGraphQLErrors } from '@apollo/client/errors';
import type { ErrorCode } from '@/mocks/errors';

export type { ErrorCode };
export type ClientErrorCode = ErrorCode | 'NETWORK' | 'UNKNOWN';

const KNOWN: readonly string[] = [
  'FORBIDDEN',
  'INVALID_STATE',
  'CONFLICT',
  'NOT_FOUND',
  'INTERNAL',
];

export function getErrorCode(error: unknown): ClientErrorCode {
  if (CombinedGraphQLErrors.is(error)) {
    for (const e of error.errors) {
      const code = e.extensions?.code;
      if (typeof code === 'string' && KNOWN.includes(code)) return code as ErrorCode;
    }
    return 'UNKNOWN';
  }
  if (error instanceof Error) {
    if (error.name === 'MockNetworkTimeoutError') return 'NETWORK';
    if (
      error instanceof TypeError ||
      error.name === 'ServerError' ||
      error.name === 'ServerParseError'
    ) {
      return 'NETWORK';
    }
  }
  return 'UNKNOWN';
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
