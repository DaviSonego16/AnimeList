import { BadGatewayException, Injectable } from '@nestjs/common';
import { MediaType } from '../shared/media-types.js';

export interface CatalogSearchResult {
  provider: 'anilist' | 'openlibrary';
  providerId: string;
  mediaType: MediaType;
  title: string;
  coverUrl?: string;
  description?: string;
  genres: string[];
  releaseYear?: number;
  author?: string;
}

@Injectable()
export class CatalogService {
  async search(query: string, mediaType: MediaType): Promise<CatalogSearchResult[]> {
    if (mediaType === 'book') return this.searchOpenLibrary(query);
    return this.searchAniList(query, mediaType);
  }

  private async searchAniList(query: string, mediaType: 'anime' | 'manga') {
    const response = await fetch('https://graphql.anilist.co', {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        query: `
          query ($search: String!, $type: MediaType!) {
            Page(perPage: 20) {
              media(search: $search, type: $type) {
                id
                title { userPreferred }
                coverImage { large }
                description(asHtml: false)
                genres
                seasonYear
                staff(perPage: 5, sort: RELEVANCE) {
                  edges {
                    role
                    node { name { full } }
                  }
                }
              }
            }
          }
        `,
        variables: { search: query, type: mediaType === 'anime' ? 'ANIME' : 'MANGA' },
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new BadGatewayException(`AniList search failed (${response.status})`);
    const payload = (await response.json()) as {
      errors?: Array<{ message: string }>;
      data?: {
        Page?: {
          media?: Array<{
            id: number;
            title?: { userPreferred?: string };
            coverImage?: { large?: string };
            description?: string | null;
            genres?: string[];
            seasonYear?: number | null;
            staff?: {
              edges?: Array<{
                role?: string;
                node?: { name?: { full?: string } };
              }>;
            };
          }>;
        };
      };
    };
    if (payload.errors?.length) {
      throw new BadGatewayException(`AniList search failed: ${payload.errors[0]?.message}`);
    }
    return (payload.data?.Page?.media ?? []).map((item) => ({
      provider: 'anilist' as const,
      providerId: String(item.id),
      mediaType,
      title: item.title?.userPreferred ?? 'Untitled',
      ...(item.coverImage?.large ? { coverUrl: item.coverImage.large } : {}),
      ...(item.description ? { description: item.description } : {}),
      genres: item.genres ?? [],
      ...(item.seasonYear ? { releaseYear: item.seasonYear } : {}),
      ...((() => {
        const staff = item.staff?.edges ?? [];
        const preferred =
          staff.find((edge) => /author|writer|story|manga/i.test(edge.role ?? ''))?.node?.name?.full ??
          staff.find((edge) => edge.node?.name?.full)?.node?.name?.full;
        return preferred ? { author: preferred } : {};
      })()),
    }));
  }

  private async searchOpenLibrary(query: string) {
    const url = new URL('https://openlibrary.org/search.json');
    url.searchParams.set('q', query);
    url.searchParams.set(
      'fields',
      'key,title,cover_i,first_publish_year,subject,description,author_name',
    );
    url.searchParams.set('limit', '20');
    const response = await fetch(url, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      throw new BadGatewayException(`Open Library search failed (${response.status})`);
    }
    const payload = (await response.json()) as {
      docs?: Array<{
        key: string;
        title?: string;
        cover_i?: number;
        first_publish_year?: number;
        subject?: string[];
        description?: string | string[];
        author_name?: string[];
      }>;
    };
    return (payload.docs ?? []).map((book) => ({
      provider: 'openlibrary' as const,
      providerId: book.key,
      mediaType: 'book' as const,
      title: book.title ?? 'Untitled',
      ...(book.cover_i
        ? { coverUrl: `https://covers.openlibrary.org/b/id/${book.cover_i}-L.jpg` }
        : {}),
      ...(book.description
        ? {
            description: Array.isArray(book.description)
              ? book.description[0]
              : book.description,
          }
        : {}),
      genres: book.subject?.slice(0, 10) ?? [],
      ...(book.first_publish_year ? { releaseYear: book.first_publish_year } : {}),
      ...(book.author_name?.[0] ? { author: book.author_name[0] } : {}),
    }));
  }
}
