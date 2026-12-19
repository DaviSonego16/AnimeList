import { Type } from 'class-transformer';
import { IsEnum, IsInt, Min, ValidateIf } from 'class-validator';
import { progressUnits } from '../../shared/media-types.js';
import type { ProgressUnit } from '../../shared/media-types.js';

export class ProgressDto {
  @IsInt()
  @Min(0)
  position!: number;

  @IsEnum(progressUnits)
  unit!: ProgressUnit;

  @ValidateIf((_, value) => value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  total?: number;
}
