/* eslint-disable @typescript-eslint/no-explicit-any */
import { execute, parse } from 'graphql';
import { createMockLink } from '../mockLink';
import type { MockContext } from '../resolvers';
import { schema } from '../schema';
import { createScenarios } from '../scenarios';
import { createStore } from '../store';

export function makeCtx(): MockContext {
  return { store: createStore(), scenarios: createScenarios({ defaultLatencyMs: 0 }) };
}

export async function run(
  ctx: MockContext,
  source: string,
  variableValues?: Record<string, unknown>,
) {
  const result = await execute({
    schema,
    document: parse(source),
    variableValues,
    contextValue: ctx,
  });
  return JSON.parse(JSON.stringify(result)) as {
    data?: Record<string, any> | null;
    errors?: { message: string; extensions?: { code?: string } }[];
  };
}

export const codeOf = (r: Awaited<ReturnType<typeof run>>) => r.errors?.[0]?.extensions?.code;

export const PUBLISH = `mutation($w: ID!, $id: ID!, $k: String!) {
  publishContent(workspaceId: $w, id: $id, idempotencyKey: $k) { id publicationStatus updatedAt }
}`;
export const UPDATE = `mutation($w: ID!, $id: ID!, $e: String!) {
  updateContentMetadata(workspaceId: $w, id: $id, input: { title: "New" }, expectedUpdatedAt: $e) { id title updatedAt }
}`;
export const GET = `query($w: ID!, $id: ID!) { content(workspaceId: $w, id: $id) { id title thumbnailUrl publicationStatus } }`;
export const LIST = `query($w: ID!, $f: ContentFilter, $p: Int, $s: Int) {
  workspaceContent(workspaceId: $w, filter: $f, page: $p, pageSize: $s) { items { id title updatedAt } totalCount page pageSize }
}`;

export function linkRun(ctx: MockContext, query: string, variables: Record<string, unknown>) {
  const link = createMockLink(ctx);
  return new Promise<{ result?: any; error?: unknown }>((resolve) => {
    let result: unknown;
    link
      .request(
        {
          query: parse(query),
          variables,
          operationName: undefined,
          extensions: {},
          getContext: () => ({}),
          setContext: () => {},
        } as never,
        (() => undefined) as never,
      )
      .subscribe({
        next: (r) => (result = r),
        error: (error) => resolve({ error }),
        complete: () => resolve({ result }),
      });
  });
}
