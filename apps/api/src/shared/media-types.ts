export const providers = ['anilist', 'openlibrary'] as const;
export type Provider = (typeof providers)[number];

export const mediaTypes = ['book', 'anime', 'manga'] as const;
export type MediaType = (typeof mediaTypes)[number];

export const libraryStatuses = [
  'planning',
  'in_progress',
  'completed',
  'paused',
  'dropped',
] as const;
export type LibraryStatus = (typeof libraryStatuses)[number];

export const progressUnits = ['episode', 'chapter', 'volume', 'page'] as const;
export type ProgressUnit = (typeof progressUnits)[number];
