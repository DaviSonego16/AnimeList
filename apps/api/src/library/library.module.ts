import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module.js';
import { LibraryEntry, LibraryEntrySchema } from '../database/schemas/library-entry.schema.js';
import { MediaItem, MediaItemSchema } from '../database/schemas/media-item.schema.js';
import { LibraryController } from './library.controller.js';
import { LibraryService } from './library.service.js';

@Module({
  imports: [
    AuthModule,
    MongooseModule.forFeature([
      { name: MediaItem.name, schema: MediaItemSchema },
      { name: LibraryEntry.name, schema: LibraryEntrySchema },
    ]),
  ],
  controllers: [LibraryController],
  providers: [LibraryService],
})
export class LibraryModule {}
