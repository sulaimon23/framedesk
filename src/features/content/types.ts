import { useFragment as unmask, type FragmentType } from '@/graphql/generated';
import {
  ContentFieldsFragmentDoc,
  type ContentFieldsFragment,
  type ContentType,
  type PublicationStatus,
  type Visibility,
} from '@/graphql/generated/graphql';

export type ContentItem = ContentFieldsFragment;

/**
 * Codegen's fragment masking is type-level only (Apollo data masking is off), so this
 * is a typed cast, not a runtime transform. Named `readContent` so it is not mistaken
 * for a hook.
 */
export function readContent(ref: FragmentType<typeof ContentFieldsFragmentDoc>): ContentItem;
export function readContent(
  ref: FragmentType<typeof ContentFieldsFragmentDoc> | null | undefined,
): ContentItem | null | undefined;
export function readContent(
  ref: FragmentType<typeof ContentFieldsFragmentDoc> | null | undefined,
): ContentItem | null | undefined {
  return unmask(ContentFieldsFragmentDoc, ref);
}

export const CONTENT_TYPES: readonly ContentType[] = ['VIDEO', 'AUDIO', 'ARTICLE', 'IMAGE'];
export const PUBLICATION_STATUSES: readonly PublicationStatus[] = ['DRAFT', 'PUBLISHED'];
export const VISIBILITIES: readonly Visibility[] = ['PUBLIC', 'PRIVATE', 'UNLISTED'];
export const PAGE_SIZES: readonly number[] = [10, 20, 50];
export const DEFAULT_PAGE_SIZE = 10;

export function humanize(value: string): string {
  const s = value.replace(/_/g, ' ').toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
}
