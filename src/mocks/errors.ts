import { GraphQLError } from 'graphql';

export type ErrorCode = 'FORBIDDEN' | 'INVALID_STATE' | 'CONFLICT' | 'NOT_FOUND' | 'INTERNAL';

export const ERROR_CODES: readonly ErrorCode[] = [
  'FORBIDDEN',
  'INVALID_STATE',
  'CONFLICT',
  'NOT_FOUND',
  'INTERNAL',
];

function make(code: ErrorCode, message: string): GraphQLError {
  return new GraphQLError(message, { extensions: { code } });
}

export const forbidden = (message = 'You do not have permission to perform this action.') =>
  make('FORBIDDEN', message);
export const invalidState = (message = 'Content is not in a valid state for this operation.') =>
  make('INVALID_STATE', message);
export const conflict = (message = 'Content was modified by someone else.') =>
  make('CONFLICT', message);
export const notFound = (message = 'Content not found.') => make('NOT_FOUND', message);
export const internal = (message = 'Internal server error.') => make('INTERNAL', message);
