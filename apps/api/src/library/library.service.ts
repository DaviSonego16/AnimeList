import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import type { LibraryEntryDocument } from '../database/schemas/library-entry.schema.js';
import { LibraryEntry } from '../database/schemas/library-entry.schema.js';
import type { MediaItemDocument } from '../database/schemas/media-item.schema.js';
import { MediaItem } from '../database/schemas/media-item.schema.js';
import { UserDocument } from '../database/schemas/user.schema.js';
import type { LibraryStatus, MediaType, Provider } from '../shared/media-types.js';
import { CreateLibraryEntryDto } from './dto/create-library-entry.dto.js';
import { ListLibraryQueryDto } from './dto/list-library-query.dto.js';
import { UpdateLibraryEntryDto } from './dto/update-library-entry.dto.js';

type PopulatedLibraryEntry = Pick<
  LibraryEntryDocument,
  '_id' | 'status' | 'progress' | 'notes'
> & {
  mediaItemId: MediaItemDocument | null;
};

@Injectable()
export class LibraryService {
  constructor(
    @InjectModel(MediaItem.name) private readonly mediaItems: Model<MediaItem>,
    @InjectModel(LibraryEntry.name) private readonly entries: Model<LibraryEntry>,
  ) {}

  async list(user: UserDocument, filters: ListLibraryQueryDto) {
    const query: { userId: Types.ObjectId; status?: LibraryStatus; mediaType?: MediaType } = {
      userId: user._id,
    };
    if (filters.status) query.status = filters.status;
    if (filters.mediaType) query.mediaType = filters.mediaType;

    const entries = await this.entries
      .find(query)
      .populate<{ mediaItemId: MediaItemDocument | null }>('mediaItemId')
      .sort({ updatedAt: -1 })
      .exec();
    return entries.map((entry) => this.serializeEntry(entry));
  }

  async create(user: UserDocument, dto: CreateLibraryEntryDto) {
    this.validateProviderMediaType(dto.provider, dto.mediaType);
    this.validateProgress(dto.progress);
    const mediaItem = await this.upsertMediaItem(dto);
    if (mediaItem.mediaType !== dto.mediaType) {
      throw new ConflictException('Provider metadata already exists with a different media type');
    }

    try {
      const entry = await this.entries.create({
        userId: user._id,
        mediaItemId: mediaItem._id,
        mediaType: dto.mediaType,
        status: dto.status ?? 'planning',
        ...(dto.progress ? { progress: dto.progress } : {}),
      });
      const populatedEntry = await entry.populate<{
        mediaItemId: MediaItemDocument | null;
      }>('mediaItemId');
      return this.serializeEntry(populatedEntry);
    } catch (error) {
      if (this.isDuplicateKey(error)) {
        throw new ConflictException('This media item is already in your library');
      }
      throw error;
    }
  }

  async update(user: UserDocument, id: string, dto: UpdateLibraryEntryDto) {
    const update: Record<string, unknown> = {};
    if (dto.status !== undefined) update.status = dto.status;
    if (dto.progress !== undefined) {
      this.validateProgress(dto.progress);
      update.progress = dto.progress;
    }
    if (dto.notes !== undefined) update.notes = dto.notes;
    if (Object.keys(update).length === 0) {
      throw new BadRequestException('At least one field must be provided');
    }

    const entry = await this.entries
      .findOneAndUpdate(
        { _id: new Types.ObjectId(id), userId: user._id },
        { $set: update },
        { new: true, runValidators: true },
      )
      .populate<{ mediaItemId: MediaItemDocument | null }>('mediaItemId')
      .exec();
    if (!entry) throw new NotFoundException('Library entry not found');
    return this.serializeEntry(entry);
  }

  async remove(user: UserDocument, id: string): Promise<void> {
    const result = await this.entries.deleteOne({
      _id: new Types.ObjectId(id),
      userId: user._id,
    });
    if (result.deletedCount === 0) throw new NotFoundException('Library entry not found');
  }

  private async upsertMediaItem(dto: CreateLibraryEntryDto) {
    const filter = { provider: dto.provider, providerId: dto.providerId };
    const setOnInsert = {
      ...filter,
      mediaType: dto.mediaType,
      title: dto.title,
      ...(dto.coverUrl !== undefined ? { coverUrl: dto.coverUrl } : {}),
      ...(dto.description !== undefined ? { description: dto.description } : {}),
      ...(dto.genres !== undefined ? { genres: dto.genres } : {}),
      ...(dto.releaseYear !== undefined ? { releaseYear: dto.releaseYear } : {}),
      ...(dto.author !== undefined ? { author: dto.author } : {}),
    };
    try {
      return await this.mediaItems
        .findOneAndUpdate(filter, { $setOnInsert: setOnInsert }, { upsert: true, new: true })
        .exec();
    } catch (error) {
      if (!this.isDuplicateKey(error)) throw error;
      const existing = await this.mediaItems.findOne(filter).exec();
      if (!existing) throw error;
      return existing;
    }
  }

  private validateProviderMediaType(provider: Provider, mediaType: MediaType) {
    if ((provider === 'openlibrary') !== (mediaType === 'book')) {
      throw new BadRequestException('Open Library is for books and AniList is for anime or manga');
    }
  }

  private validateProgress(progress?: { position: number; total?: number }) {
    if (progress?.total !== undefined && progress.total < progress.position) {
      throw new BadRequestException('Progress total cannot be less than the current position');
    }
  }

  private serializeEntry(entry: PopulatedLibraryEntry) {
    const item = entry.mediaItemId;
    if (!item) {
      throw new NotFoundException('Library entry references a missing catalog item');
    }
    return {
      _id: entry._id.toString(),
      status: entry.status,
      ...(entry.progress ? { progress: entry.progress } : {}),
      ...(entry.notes !== undefined ? { notes: entry.notes } : {}),
      mediaItem: {
        provider: item.provider,
        providerId: item.providerId,
        mediaType: item.mediaType,
        title: item.title,
        ...(item.coverUrl ? { coverUrl: item.coverUrl } : {}),
        ...(item.description ? { description: item.description } : {}),
        genres: item.genres,
        ...(item.releaseYear !== undefined ? { releaseYear: item.releaseYear } : {}),
        ...(item.author ? { author: item.author } : {}),
      },
    };
  }

  private isDuplicateKey(error: unknown): error is { code: number } {
    return typeof error === 'object' && error !== null && 'code' in error && error.code === 11000;
  }
}
