import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsInt,
  IsObject,
  IsString,
  IsUrl,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import {
  libraryStatuses,
  mediaTypes,
  providers,
} from '../../shared/media-types.js';
import type { LibraryStatus, MediaType, Provider } from '../../shared/media-types.js';
import { ProgressDto } from './progress.dto.js';

export class CreateLibraryEntryDto {
  @IsEnum(providers)
  provider!: Provider;

  @IsString()
  @MaxLength(100)
  providerId!: string;

  @IsEnum(mediaTypes)
  mediaType!: MediaType;

  @IsString()
  @MaxLength(500)
  title!: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  coverUrl?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(20000)
  description?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  genres?: string[];

  @ValidateIf((_, value) => value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(9999)
  releaseYear?: number;

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(500)
  author?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsEnum(libraryStatuses)
  status?: LibraryStatus;

  @ValidateIf((_, value) => value !== undefined)
  @IsObject()
  @ValidateNested()
  @Type(() => ProgressDto)
  progress?: ProgressDto;
}
