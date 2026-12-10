/**
 * Error codes the API puts in `extensions.code`. Shared by the client (lib/errors.ts) and
 * the mock server (mocks/errors.ts) so production code never imports from `@/mocks`.
 */
export type ErrorCode = 'FORBIDDEN' | 'INVALID_STATE' | 'CONFLICT' | 'NOT_FOUND' | 'INTERNAL';

export const ERROR_CODES: readonly ErrorCode[] = [
  'FORBIDDEN',
  'INVALID_STATE',
  'CONFLICT',
  'NOT_FOUND',
  'INTERNAL',
];
