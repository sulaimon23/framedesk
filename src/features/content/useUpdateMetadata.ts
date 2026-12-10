import { useCallback } from 'react';
import { useMutation } from '@apollo/client/react';
import { UpdateContentMetadataDocument, type Visibility } from '@/graphql/generated/graphql';
import { getErrorCode, type ClientErrorCode } from '@/lib/errors';
import { evictContentLists } from './contentCache';

export interface MetadataInput {
  title: string;
  description: string | null;
  visibility: Visibility;
}

export type UpdateResult = { ok: true } | { ok: false; code: ClientErrorCode };

/**
 * Optimistic-concurrency metadata update. `expectedUpdatedAt` must be the version the
 * form was *seeded from*, not whatever the cache holds at submit time: if the cache was
 * silently refreshed while the user typed, sending the newer timestamp would overwrite a
 * change the user never saw.
 *
 * The mutation returns the full `Content`, which Apollo normalizes by id, so the detail
 * page and any list row showing this item update with no manual cache work.
 */
export function useUpdateMetadata(workspaceId: string, id: string) {
  const [mutate, { loading }] = useMutation(UpdateContentMetadataDocument);

  const update = useCallback(
    async (input: MetadataInput, expectedUpdatedAt: string): Promise<UpdateResult> => {
      try {
        await mutate({
          variables: { workspaceId, id, input, expectedUpdatedAt },
          // Title/visibility changes can change which filtered lists contain the item.
          update: evictContentLists,
        });
        return { ok: true };
      } catch (err) {
        return { ok: false, code: getErrorCode(err) };
      }
    },
    [mutate, workspaceId, id],
  );

  return { update, loading };
}
