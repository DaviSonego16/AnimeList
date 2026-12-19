import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import type { MediaType, Provider } from '../../shared/media-types.js';

export type MediaItemDocument = HydratedDocument<MediaItem>;

@Schema({ timestamps: true, collection: 'media_items' })
export class MediaItem {
  @Prop({ required: true, enum: ['anilist', 'openlibrary'] })
  provider!: Provider;

  @Prop({ required: true, trim: true })
  providerId!: string;

  @Prop({ required: true, enum: ['book', 'anime', 'manga'] })
  mediaType!: MediaType;

  @Prop({ required: true, trim: true })
  title!: string;

  @Prop()
  coverUrl?: string;

  @Prop({ maxlength: 20000 })
  description?: string;

  @Prop({ type: [String], default: [] })
  genres!: string[];

  @Prop({ min: 0, max: 9999 })
  releaseYear?: number;

  @Prop({ trim: true, maxlength: 500 })
  author?: string;
}

export const MediaItemSchema = SchemaFactory.createForClass(MediaItem);
MediaItemSchema.index({ provider: 1, providerId: 1 }, { unique: true });
