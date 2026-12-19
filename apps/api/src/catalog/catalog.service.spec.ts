import { BadGatewayException } from '@nestjs/common';
import { CatalogService } from './catalog.service.js';

describe('CatalogService', () => {
  const service = new CatalogService();
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('maps AniList search results to the shared catalog shape', async () => {
    const fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: {
            Page: {
              media: [
                {
                  id: 123,
                  title: { userPreferred: 'Example Anime' },
                  coverImage: { large: 'https://example.test/cover.jpg' },
                  description: 'Synopsis',
                  genres: ['Drama'],
                  seasonYear: 2024,
                },
              ],
            },
          },
        }),
        { status: 200 },
      ),
    );
    globalThis.fetch = fetch;

    const results = await service.search('example', 'anime');

    expect(JSON.parse(String(fetch.mock.calls[0]?.[1]?.body)).variables.type).toBe('ANIME');
    expect(results).toEqual([
      {
        provider: 'anilist',
        providerId: '123',
        mediaType: 'anime',
        title: 'Example Anime',
        coverUrl: 'https://example.test/cover.jpg',
        description: 'Synopsis',
        genres: ['Drama'],
        releaseYear: 2024,
      },
    ]);
  });

  it('surfaces provider failures instead of returning an empty result', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(new Response('unavailable', { status: 503 }));

    await expect(service.search('example', 'book')).rejects.toBeInstanceOf(
      BadGatewayException,
    );
  });
});
