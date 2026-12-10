import { formatDate, formatRelative } from '../dates';

const now = new Date('2026-12-10T12:00:00Z');

describe('formatDate', () => {
  it('formats as D Mon YYYY', () => {
    expect(formatDate('2026-12-10T08:00:00Z')).toBe('10 Dec 2026');
    expect(formatDate('2026-01-03T00:00:00Z')).toBe('3 Jan 2026');
  });
  it('returns empty string for invalid input', () => {
    expect(formatDate('nope')).toBe('');
  });
});

describe('formatRelative', () => {
  it('handles seconds, minutes, hours, days', () => {
    expect(formatRelative('2026-12-10T11:59:40Z', now)).toBe('just now');
    expect(formatRelative('2026-12-10T11:59:00Z', now)).toBe('1 minute ago');
    expect(formatRelative('2026-12-10T11:30:00Z', now)).toBe('30 minutes ago');
    expect(formatRelative('2026-12-10T10:00:00Z', now)).toBe('2 hours ago');
    expect(formatRelative('2026-12-07T12:00:00Z', now)).toBe('3 days ago');
  });
  it('falls back to formatDate after a week or for future dates', () => {
    expect(formatRelative('2026-11-20T12:00:00Z', now)).toBe('20 Nov 2026');
    expect(formatRelative('2026-12-25T12:00:00Z', now)).toBe('25 Dec 2026');
  });
  it('returns empty string for invalid input', () => {
    expect(formatRelative('bad', now)).toBe('');
  });
});
