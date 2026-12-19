import { Type } from 'class-transformer';
import {
  IsEnum,
  IsObject,
  IsString,
  MaxLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { libraryStatuses } from '../../shared/media-types.js';
import type { LibraryStatus } from '../../shared/media-types.js';
import { ProgressDto } from './progress.dto.js';

export class UpdateLibraryEntryDto {
  @ValidateIf((_, value) => value !== undefined)
  @IsEnum(libraryStatuses)
  status?: LibraryStatus;

  @ValidateIf((_, value) => value !== undefined)
  @IsObject()
  @ValidateNested()
  @Type(() => ProgressDto)
  progress?: ProgressDto;

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(5000)
  notes?: string;
}
