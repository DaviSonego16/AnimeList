import { IsEnum, ValidateIf } from 'class-validator';
import { libraryStatuses, mediaTypes } from '../../shared/media-types.js';
import type { LibraryStatus, MediaType } from '../../shared/media-types.js';

export class ListLibraryQueryDto {
  @ValidateIf((_, value) => value !== undefined)
  @IsEnum(libraryStatuses)
  status?: LibraryStatus;

  @ValidateIf((_, value) => value !== undefined)
  @IsEnum(mediaTypes)
  mediaType?: MediaType;
}
