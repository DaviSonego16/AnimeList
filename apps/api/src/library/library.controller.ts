import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import type { UserDocument } from '../database/schemas/user.schema.js';
import { ParseObjectIdPipe } from '../shared/parse-object-id.pipe.js';
import { AuthGuard } from '../auth/auth.guard.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { CreateLibraryEntryDto } from './dto/create-library-entry.dto.js';
import { ListLibraryQueryDto } from './dto/list-library-query.dto.js';
import { UpdateLibraryEntryDto } from './dto/update-library-entry.dto.js';
import { LibraryService } from './library.service.js';

@Controller('library')
@UseGuards(AuthGuard)
export class LibraryController {
  constructor(private readonly library: LibraryService) {}

  @Get()
  list(@CurrentUser() user: UserDocument, @Query() query: ListLibraryQueryDto) {
    return this.library.list(user, query);
  }

  @Post()
  create(@CurrentUser() user: UserDocument, @Body() dto: CreateLibraryEntryDto) {
    return this.library.create(user, dto);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: UserDocument,
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateLibraryEntryDto,
  ) {
    return this.library.update(user, id, dto);
  }

  @Delete(':id')
  remove(@CurrentUser() user: UserDocument, @Param('id', ParseObjectIdPipe) id: string) {
    return this.library.remove(user, id);
  }
}
