/* eslint-disable */
import * as types from './graphql';
import type { TypedDocumentNode as DocumentNode } from '@graphql-typed-document-node/core';

/**
 * Map of all GraphQL operations in the project.
 *
 * This map has several performance disadvantages:
 * 1. It is not tree-shakeable, so it will include all operations in the project.
 * 2. It is not minifiable, so the string of a GraphQL query will be multiple times inside the bundle.
 * 3. It does not support dead code elimination, so it will add unused operations.
 *
 * Therefore it is highly recommended to use the babel or swc plugin for production.
 * Learn more about it here: https://the-guild.dev/graphql/codegen/plugins/presets/preset-client#reducing-bundle-size
 */
type Documents = {
    "query GetContent($workspaceId: ID!, $id: ID!) {\n  content(workspaceId: $workspaceId, id: $id) {\n    ...ContentFields\n  }\n}": typeof types.GetContentDocument,
    "query GetWorkspaceContent($workspaceId: ID!, $filter: ContentFilter, $page: Int, $pageSize: Int) {\n  workspaceContent(\n    workspaceId: $workspaceId\n    filter: $filter\n    page: $page\n    pageSize: $pageSize\n  ) {\n    items {\n      ...ContentFields\n    }\n    totalCount\n    page\n    pageSize\n  }\n}": typeof types.GetWorkspaceContentDocument,
    "query GetWorkspacePermissions($workspaceId: ID!) {\n  workspacePermissions(workspaceId: $workspaceId) {\n    ...PermissionFields\n  }\n}": typeof types.GetWorkspacePermissionsDocument,
    "query GetWorkspaces {\n  workspaces {\n    id\n    name\n    slug\n  }\n}": typeof types.GetWorkspacesDocument,
    "mutation PublishContent($workspaceId: ID!, $id: ID!, $idempotencyKey: String!) {\n  publishContent(\n    workspaceId: $workspaceId\n    id: $id\n    idempotencyKey: $idempotencyKey\n  ) {\n    ...ContentFields\n  }\n}": typeof types.PublishContentDocument,
    "mutation SimulateSetRole($workspaceId: ID!, $role: Role!) {\n  _simulateSetRole(workspaceId: $workspaceId, role: $role) {\n    ...PermissionFields\n  }\n}": typeof types.SimulateSetRoleDocument,
    "mutation UnpublishContent($workspaceId: ID!, $id: ID!, $idempotencyKey: String!) {\n  unpublishContent(\n    workspaceId: $workspaceId\n    id: $id\n    idempotencyKey: $idempotencyKey\n  ) {\n    ...ContentFields\n  }\n}": typeof types.UnpublishContentDocument,
    "mutation UpdateContentMetadata($workspaceId: ID!, $id: ID!, $input: UpdateContentMetadataInput!, $expectedUpdatedAt: String!) {\n  updateContentMetadata(\n    workspaceId: $workspaceId\n    id: $id\n    input: $input\n    expectedUpdatedAt: $expectedUpdatedAt\n  ) {\n    ...ContentFields\n  }\n}": typeof types.UpdateContentMetadataDocument,
    "fragment ContentFields on Content {\n  id\n  workspaceId\n  title\n  description\n  thumbnailUrl\n  type\n  publicationStatus\n  visibility\n  processingStatus\n  updatedAt\n}\n\nfragment PermissionFields on WorkspacePermissions {\n  workspaceId\n  role\n  canView\n  canEdit\n  canPublish\n  canUnpublish\n}": typeof types.ContentFieldsFragmentDoc,
};
const documents: Documents = {
    "query GetContent($workspaceId: ID!, $id: ID!) {\n  content(workspaceId: $workspaceId, id: $id) {\n    ...ContentFields\n  }\n}": types.GetContentDocument,
    "query GetWorkspaceContent($workspaceId: ID!, $filter: ContentFilter, $page: Int, $pageSize: Int) {\n  workspaceContent(\n    workspaceId: $workspaceId\n    filter: $filter\n    page: $page\n    pageSize: $pageSize\n  ) {\n    items {\n      ...ContentFields\n    }\n    totalCount\n    page\n    pageSize\n  }\n}": types.GetWorkspaceContentDocument,
    "query GetWorkspacePermissions($workspaceId: ID!) {\n  workspacePermissions(workspaceId: $workspaceId) {\n    ...PermissionFields\n  }\n}": types.GetWorkspacePermissionsDocument,
    "query GetWorkspaces {\n  workspaces {\n    id\n    name\n    slug\n  }\n}": types.GetWorkspacesDocument,
    "mutation PublishContent($workspaceId: ID!, $id: ID!, $idempotencyKey: String!) {\n  publishContent(\n    workspaceId: $workspaceId\n    id: $id\n    idempotencyKey: $idempotencyKey\n  ) {\n    ...ContentFields\n  }\n}": types.PublishContentDocument,
    "mutation SimulateSetRole($workspaceId: ID!, $role: Role!) {\n  _simulateSetRole(workspaceId: $workspaceId, role: $role) {\n    ...PermissionFields\n  }\n}": types.SimulateSetRoleDocument,
    "mutation UnpublishContent($workspaceId: ID!, $id: ID!, $idempotencyKey: String!) {\n  unpublishContent(\n    workspaceId: $workspaceId\n    id: $id\n    idempotencyKey: $idempotencyKey\n  ) {\n    ...ContentFields\n  }\n}": types.UnpublishContentDocument,
    "mutation UpdateContentMetadata($workspaceId: ID!, $id: ID!, $input: UpdateContentMetadataInput!, $expectedUpdatedAt: String!) {\n  updateContentMetadata(\n    workspaceId: $workspaceId\n    id: $id\n    input: $input\n    expectedUpdatedAt: $expectedUpdatedAt\n  ) {\n    ...ContentFields\n  }\n}": types.UpdateContentMetadataDocument,
    "fragment ContentFields on Content {\n  id\n  workspaceId\n  title\n  description\n  thumbnailUrl\n  type\n  publicationStatus\n  visibility\n  processingStatus\n  updatedAt\n}\n\nfragment PermissionFields on WorkspacePermissions {\n  workspaceId\n  role\n  canView\n  canEdit\n  canPublish\n  canUnpublish\n}": types.ContentFieldsFragmentDoc,
};

/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 *
 *
 * @example
 * ```ts
 * const query = graphql(`query GetUser($id: ID!) { user(id: $id) { name } }`);
 * ```
 *
 * The query argument is unknown!
 * Please regenerate the types.
 */
export function graphql(source: string): unknown;

/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "query GetContent($workspaceId: ID!, $id: ID!) {\n  content(workspaceId: $workspaceId, id: $id) {\n    ...ContentFields\n  }\n}"): (typeof documents)["query GetContent($workspaceId: ID!, $id: ID!) {\n  content(workspaceId: $workspaceId, id: $id) {\n    ...ContentFields\n  }\n}"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "query GetWorkspaceContent($workspaceId: ID!, $filter: ContentFilter, $page: Int, $pageSize: Int) {\n  workspaceContent(\n    workspaceId: $workspaceId\n    filter: $filter\n    page: $page\n    pageSize: $pageSize\n  ) {\n    items {\n      ...ContentFields\n    }\n    totalCount\n    page\n    pageSize\n  }\n}"): (typeof documents)["query GetWorkspaceContent($workspaceId: ID!, $filter: ContentFilter, $page: Int, $pageSize: Int) {\n  workspaceContent(\n    workspaceId: $workspaceId\n    filter: $filter\n    page: $page\n    pageSize: $pageSize\n  ) {\n    items {\n      ...ContentFields\n    }\n    totalCount\n    page\n    pageSize\n  }\n}"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "query GetWorkspacePermissions($workspaceId: ID!) {\n  workspacePermissions(workspaceId: $workspaceId) {\n    ...PermissionFields\n  }\n}"): (typeof documents)["query GetWorkspacePermissions($workspaceId: ID!) {\n  workspacePermissions(workspaceId: $workspaceId) {\n    ...PermissionFields\n  }\n}"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "query GetWorkspaces {\n  workspaces {\n    id\n    name\n    slug\n  }\n}"): (typeof documents)["query GetWorkspaces {\n  workspaces {\n    id\n    name\n    slug\n  }\n}"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "mutation PublishContent($workspaceId: ID!, $id: ID!, $idempotencyKey: String!) {\n  publishContent(\n    workspaceId: $workspaceId\n    id: $id\n    idempotencyKey: $idempotencyKey\n  ) {\n    ...ContentFields\n  }\n}"): (typeof documents)["mutation PublishContent($workspaceId: ID!, $id: ID!, $idempotencyKey: String!) {\n  publishContent(\n    workspaceId: $workspaceId\n    id: $id\n    idempotencyKey: $idempotencyKey\n  ) {\n    ...ContentFields\n  }\n}"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "mutation SimulateSetRole($workspaceId: ID!, $role: Role!) {\n  _simulateSetRole(workspaceId: $workspaceId, role: $role) {\n    ...PermissionFields\n  }\n}"): (typeof documents)["mutation SimulateSetRole($workspaceId: ID!, $role: Role!) {\n  _simulateSetRole(workspaceId: $workspaceId, role: $role) {\n    ...PermissionFields\n  }\n}"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "mutation UnpublishContent($workspaceId: ID!, $id: ID!, $idempotencyKey: String!) {\n  unpublishContent(\n    workspaceId: $workspaceId\n    id: $id\n    idempotencyKey: $idempotencyKey\n  ) {\n    ...ContentFields\n  }\n}"): (typeof documents)["mutation UnpublishContent($workspaceId: ID!, $id: ID!, $idempotencyKey: String!) {\n  unpublishContent(\n    workspaceId: $workspaceId\n    id: $id\n    idempotencyKey: $idempotencyKey\n  ) {\n    ...ContentFields\n  }\n}"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "mutation UpdateContentMetadata($workspaceId: ID!, $id: ID!, $input: UpdateContentMetadataInput!, $expectedUpdatedAt: String!) {\n  updateContentMetadata(\n    workspaceId: $workspaceId\n    id: $id\n    input: $input\n    expectedUpdatedAt: $expectedUpdatedAt\n  ) {\n    ...ContentFields\n  }\n}"): (typeof documents)["mutation UpdateContentMetadata($workspaceId: ID!, $id: ID!, $input: UpdateContentMetadataInput!, $expectedUpdatedAt: String!) {\n  updateContentMetadata(\n    workspaceId: $workspaceId\n    id: $id\n    input: $input\n    expectedUpdatedAt: $expectedUpdatedAt\n  ) {\n    ...ContentFields\n  }\n}"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "fragment ContentFields on Content {\n  id\n  workspaceId\n  title\n  description\n  thumbnailUrl\n  type\n  publicationStatus\n  visibility\n  processingStatus\n  updatedAt\n}\n\nfragment PermissionFields on WorkspacePermissions {\n  workspaceId\n  role\n  canView\n  canEdit\n  canPublish\n  canUnpublish\n}"): (typeof documents)["fragment ContentFields on Content {\n  id\n  workspaceId\n  title\n  description\n  thumbnailUrl\n  type\n  publicationStatus\n  visibility\n  processingStatus\n  updatedAt\n}\n\nfragment PermissionFields on WorkspacePermissions {\n  workspaceId\n  role\n  canView\n  canEdit\n  canPublish\n  canUnpublish\n}"];

export function graphql(source: string) {
  return (documents as any)[source] ?? {};
}

export type DocumentType<TDocumentNode extends DocumentNode<any, any>> = TDocumentNode extends DocumentNode<  infer TType,  any>  ? TType  : never;