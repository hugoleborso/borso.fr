import { Hono } from 'hono';

interface Folder {
  readonly name: string;
  readonly folders: readonly Folder[];
}

interface Song {
  readonly id: string & { readonly brand: 'song' };
  readonly status: 'idea' | 'ready';
  readonly deezerAlbumId: string | null;
  readonly energy: number;
  readonly isPlayed: boolean;
  readonly note?: string;
  readonly wish: string | undefined;
  readonly createdAt: Date;
  readonly lineup: Readonly<Record<string, number>>;
  readonly chart: { readonly kind: 'pdf'; readonly key: string } | { readonly kind: 'text' };
}

declare const SONG: Song;
const FOLDER: Folder = { name: 'root', folders: [] };

const router = new Hono()
  .get('/api/songs', (context) => context.json({ songs: [SONG] }))
  .get('/api/songs/:id', (context) =>
    context.req.param('id') === ''
      ? context.json({ error: 'unknown' }, 404)
      : context.json({ song: SONG }, 200),
  )
  .get('/api/folders', (context) => context.json(FOLDER))
  .get('/api/page', (context) => context.text('page'))
  .post('/api/songs', (context) =>
    context.req.query('isNew') === undefined
      ? context.json({ id: 'known' }, 200)
      : context.json({ created: true }, 201),
  );

export type AppRouter = typeof router;
export type EmptyRouter = Hono;
