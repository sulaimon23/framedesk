import type {
  ContentType,
  ProcessingStatus,
  PublicationStatus,
  Role,
  Visibility,
} from '@/graphql/generated/graphql';

export interface ContentRecord {
  id: string;
  workspaceId: string;
  title: string;
  description: string | null;
  thumbnailUrl: string | null;
  type: ContentType;
  publicationStatus: PublicationStatus;
  visibility: Visibility;
  processingStatus: ProcessingStatus;
  updatedAt: string;
}

export interface WorkspaceRecord {
  id: string;
  name: string;
  slug: string;
}

/** What the server remembers about an idempotency key: the request and its response. */
export interface IdempotencyRecord {
  op: 'publish' | 'unpublish';
  id: string;
  /** Snapshot of the response at commit time (not the live record). */
  result: ContentRecord;
}

export interface Store {
  workspaces: WorkspaceRecord[];
  content: Map<string, ContentRecord>;
  roles: Map<string, Role>;
  /** Keyed by `${workspaceId}:${idempotencyKey}`. */
  idempotency: Map<string, IdempotencyRecord>;
  clock: { next(): string };
  /** Count of successful state-changing writes (useful to assert "no second write"). */
  writeCount: number;
}

type Seed = [
  suffix: number,
  title: string,
  type: ContentType,
  pub: PublicationStatus,
  vis: Visibility,
  proc: ProcessingStatus,
  updatedAt: string,
  description: string,
];

const NORTHWIND: Seed[] = [
  [
    1,
    'Spring Brand Film',
    'VIDEO',
    'PUBLISHED',
    'PUBLIC',
    'READY',
    '2026-12-04T10:15:00.000Z',
    'Thirty second brand film for the spring campaign.',
  ],
  [
    2,
    'Q4 Earnings Podcast',
    'AUDIO',
    'PUBLISHED',
    'PUBLIC',
    'READY',
    '2026-12-02T08:30:00.000Z',
    'Quarterly earnings walkthrough with the finance team.',
  ],
  [
    3,
    'Keynote 2026',
    'VIDEO',
    'DRAFT',
    'PRIVATE',
    'PROCESSING',
    '2026-12-08T16:45:00.000Z',
    'Full-length keynote recording from the annual conference.',
  ],
  [
    4,
    'Product Launch Article',
    'ARTICLE',
    'PUBLISHED',
    'UNLISTED',
    'READY',
    '2026-11-28T12:00:00.000Z',
    'Announcement post for the new product line.',
  ],
  [
    5,
    'Behind the Scenes Reel',
    'VIDEO',
    'DRAFT',
    'PRIVATE',
    'FAILED',
    '2026-12-06T09:20:00.000Z',
    'Raw footage compilation. Transcoding failed on upload.',
  ],
  [
    6,
    'Team Offsite Photos',
    'IMAGE',
    'DRAFT',
    'PRIVATE',
    'READY',
    '2026-11-20T14:10:00.000Z',
    'Photo set from the November team offsite.',
  ],
  [
    7,
    'Customer Story: Acme',
    'ARTICLE',
    'DRAFT',
    'UNLISTED',
    'READY',
    '2026-12-01T11:05:00.000Z',
    'Case study draft awaiting legal review.',
  ],
  [
    8,
    'Weekly Audio Digest',
    'AUDIO',
    'PUBLISHED',
    'PUBLIC',
    'READY',
    '2026-11-25T07:45:00.000Z',
    'Short weekly roundup of company news.',
  ],
];

const STUDIO: Seed[] = [
  [
    1,
    'Studio Tour 360',
    'VIDEO',
    'PUBLISHED',
    'PUBLIC',
    'READY',
    '2026-12-05T13:00:00.000Z',
    'Walkthrough of the new studio space.',
  ],
  [
    2,
    'Ceramics Workshop Guide',
    'ARTICLE',
    'PUBLISHED',
    'PUBLIC',
    'READY',
    '2026-12-03T09:10:00.000Z',
    'Step by step guide to the beginner ceramics workshop.',
  ],
  [
    3,
    'Loft Sessions Vol. 3',
    'AUDIO',
    'DRAFT',
    'PRIVATE',
    'PROCESSING',
    '2026-12-07T18:30:00.000Z',
    'Live acoustic recordings, mastering in progress.',
  ],
  [
    4,
    'Artist Portrait Series',
    'IMAGE',
    'PUBLISHED',
    'UNLISTED',
    'READY',
    '2026-11-30T15:25:00.000Z',
    'Portrait photography of resident artists.',
  ],
  [
    5,
    'Winter Exhibition Teaser',
    'VIDEO',
    'DRAFT',
    'PRIVATE',
    'READY',
    '2026-12-09T10:00:00.000Z',
    'Teaser cut for the winter exhibition.',
  ],
  [
    6,
    'Membership FAQ',
    'ARTICLE',
    'DRAFT',
    'PUBLIC',
    'READY',
    '2026-11-22T08:00:00.000Z',
    'Frequently asked questions about studio membership.',
  ],
  [
    7,
    'Open Studio Night Recap',
    'AUDIO',
    'DRAFT',
    'UNLISTED',
    'FAILED',
    '2026-11-18T20:40:00.000Z',
    'Audio recap; the file failed validation.',
  ],
  [
    8,
    'Gallery Wall Photos',
    'IMAGE',
    'PUBLISHED',
    'PUBLIC',
    'READY',
    '2026-11-15T12:30:00.000Z',
    'Installation photos of the gallery wall.',
  ],
];

const CLOCK_START = Date.parse('2026-12-10T09:00:00.000Z');

function seedContent(prefix: string, workspaceId: string, seeds: Seed[]): ContentRecord[] {
  return seeds.map(
    ([n, title, type, publicationStatus, visibility, processingStatus, updatedAt, description]) => {
      const id = `${prefix}-${n}`;
      return {
        id,
        workspaceId,
        title,
        description,
        thumbnailUrl: `https://picsum.photos/seed/${id}/320/180`,
        type,
        publicationStatus,
        visibility,
        processingStatus,
        updatedAt,
      };
    },
  );
}

export function createStore(): Store {
  const items = [
    ...seedContent('nw', 'ws-northwind', NORTHWIND),
    ...seedContent('sl', 'ws-studio', STUDIO),
  ];
  let ticks = 0;
  return {
    workspaces: [
      { id: 'ws-northwind', name: 'Northwind Media', slug: 'northwind' },
      { id: 'ws-studio', name: 'Studio Loft', slug: 'studio' },
    ],
    content: new Map(items.map((c) => [c.id, c])),
    roles: new Map<string, Role>([
      ['ws-northwind', 'OWNER'],
      ['ws-studio', 'OWNER'],
    ]),
    idempotency: new Map(),
    clock: {
      next() {
        ticks += 1;
        return new Date(CLOCK_START + ticks * 60_000).toISOString();
      },
    },
    writeCount: 0,
  };
}

/** Browser singleton. */
export const browserStore: Store = createStore();
