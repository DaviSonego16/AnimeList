import { Transform } from 'class-transformer';
import { IsEnum, IsString, MaxLength, MinLength } from 'class-validator';
import { mediaTypes } from '../../shared/media-types.js';
import type { MediaType } from '../../shared/media-types.js';

export class SearchCatalogQueryDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  q!: string;

  @IsEnum(mediaTypes)
  mediaType!: MediaType;
}
