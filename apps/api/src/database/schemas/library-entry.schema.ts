import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Schema as MongooseSchema, Types } from 'mongoose';
import type { HydratedDocument } from 'mongoose';
import type { MediaType, LibraryStatus, ProgressUnit } from '../../shared/media-types.js';

export type LibraryEntryDocument = HydratedDocument<LibraryEntry>;

@Schema({ _id: false })
export class Progress {
  @Prop({ required: true, min: 0 })
  position!: number;

  @Prop({ required: true, enum: ['episode', 'chapter', 'volume', 'page'] })
  unit!: ProgressUnit;

  @Prop({ min: 1 })
  total?: number;
}

export const ProgressSchema = SchemaFactory.createForClass(Progress);

@Schema({ timestamps: true, collection: 'library_entries' })
export class LibraryEntry {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  userId!: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'MediaItem', required: true })
  mediaItemId!: Types.ObjectId;

  @Prop({ required: true, enum: ['book', 'anime', 'manga'] })
  mediaType!: MediaType;

  @Prop({
    required: true,
    enum: ['planning', 'in_progress', 'completed', 'paused', 'dropped'],
    default: 'planning',
  })
  status!: LibraryStatus;

  @Prop({ type: ProgressSchema })
  progress?: Progress;

  @Prop({ maxlength: 5000 })
  notes?: string;
}

export const LibraryEntrySchema = SchemaFactory.createForClass(LibraryEntry);
LibraryEntrySchema.index({ userId: 1, mediaItemId: 1 }, { unique: true });
LibraryEntrySchema.index({ userId: 1, status: 1, mediaType: 1 });
