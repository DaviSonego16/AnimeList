import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PLATFORM_ID } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { LanguageService } from './language.service';

type MediaType = 'anime' | 'manga' | 'book';
type LibraryStatus = 'planning' | 'in_progress' | 'completed' | 'paused' | 'dropped';
type ProgressUnit = 'episode' | 'chapter' | 'volume' | 'page';

interface MediaItem {
  provider: 'anilist' | 'openlibrary';
  providerId: string;
  mediaType: MediaType;
  title: string;
  coverUrl?: string;
  description?: string;
  genres?: string[];
  releaseYear?: number;
  author?: string;
}

interface Progress {
  position: number;
  unit: ProgressUnit;
  total?: number;
}

interface LibraryEntry {
  _id: string;
  status: LibraryStatus;
  progress?: Progress;
  notes?: string;
  mediaItem: MediaItem;
}

interface AuthResponse {
  accessToken: string;
  user: { id: string; email: string };
}

@Component({
  imports: [FormsModule],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  private readonly http = inject(HttpClient);
  private readonly document = inject(DOCUMENT);
  private readonly platformId = inject(PLATFORM_ID);
  protected readonly language = inject(LanguageService);
  protected readonly copy = this.language.copy;

  protected readonly entries = signal<LibraryEntry[]>([]);
  protected readonly results = signal<MediaItem[]>([]);
  protected readonly loading = signal(false);
  protected readonly searching = signal(false);
  protected readonly saving = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly successMessage = signal('');
  protected readonly token = signal(this.readToken());
  protected readonly userEmail = signal('');
  protected readonly searchOpen = signal(false);
  protected readonly authMode = signal<'login' | 'register'>('login');

  protected selectedType: 'all' | MediaType = 'all';
  protected selectedStatus: 'all' | LibraryStatus = 'all';
  protected searchType: MediaType = 'anime';
  protected searchQuery = '';
  protected email = '';
  protected password = '';
  protected confirmPassword = '';

  constructor() {
    if (this.token()) {
      void this.restoreSession();
    }
  }

  protected get filteredEntries(): LibraryEntry[] {
    return this.entries().filter((entry) => {
      const matchesType = this.selectedType === 'all' || entry.mediaItem.mediaType === this.selectedType;
      const matchesStatus = this.selectedStatus === 'all' || entry.status === this.selectedStatus;
      return matchesType && matchesStatus;
    });
  }

  protected countFor(status: LibraryStatus): number {
    return this.entries().filter((entry) => entry.status === status).length;
  }

  protected async submitAuth(event: Event): Promise<void> {
    event.preventDefault();
    this.errorMessage.set('');
    if (this.authMode() === 'register' && this.password !== this.confirmPassword) {
      this.errorMessage.set(this.copy().passwordMismatch);
      return;
    }

    this.saving.set(true);
    try {
      const endpoint = this.authMode() === 'register' ? 'register' : 'login';
      const result = await firstValueFrom(
        this.http.post<AuthResponse>(`/api/auth/${endpoint}`, {
          email: this.email,
          password: this.password,
        }),
      );
      this.storeToken(result.accessToken);
      this.token.set(result.accessToken);
      this.userEmail.set(result.user.email);
      this.password = '';
      this.confirmPassword = '';
      await this.loadLibrary();
    } catch (error) {
      this.errorMessage.set(this.messageFor(error));
    } finally {
      this.saving.set(false);
    }
  }

  protected async loadLibrary(): Promise<void> {
    if (!this.token()) return;
    this.loading.set(true);
    this.errorMessage.set('');
    try {
      const entries = await firstValueFrom(
        this.http.get<LibraryEntry[]>('/api/library', { headers: this.authHeaders() }),
      );
      this.entries.set(entries);
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        this.signOut();
      }
      this.errorMessage.set(this.messageFor(error));
    } finally {
      this.loading.set(false);
    }
  }

  protected async searchCatalog(event: Event): Promise<void> {
    event.preventDefault();
    const query = this.searchQuery.trim();
    if (!query) return;
    this.searching.set(true);
    this.errorMessage.set('');
    this.results.set([]);
    try {
      const results = await firstValueFrom(
        this.http.get<MediaItem[]>('/api/catalog/search', {
          params: { q: query, mediaType: this.searchType },
        }),
      );
      this.results.set(results);
    } catch (error) {
      this.errorMessage.set(this.messageFor(error));
    } finally {
      this.searching.set(false);
    }
  }

  protected async addToLibrary(item: MediaItem): Promise<void> {
    this.saving.set(true);
    this.errorMessage.set('');
    try {
      const entry = await firstValueFrom(
        this.http.post<LibraryEntry>(
          '/api/library',
          {
            ...item,
            status: 'planning',
          },
          { headers: this.authHeaders() },
        ),
      );
      this.entries.update((current) => [entry, ...current.filter((saved) => saved._id !== entry._id)]);
      this.successMessage.set(this.copy().addedToLibrary);
      this.results.update((current) =>
        current.filter(
          (result) => result.provider !== item.provider || result.providerId !== item.providerId,
        ),
      );
    } catch (error) {
      this.errorMessage.set(this.messageFor(error));
    } finally {
      this.saving.set(false);
    }
  }

  protected async updateStatus(entry: LibraryEntry, event: Event): Promise<void> {
    const status = (event.target as HTMLSelectElement).value as LibraryStatus;
    await this.updateEntry(entry, { status });
  }

  protected async updateProgress(entry: LibraryEntry, event: Event): Promise<void> {
    const rawValue = (event.target as HTMLInputElement).value;
    if (!rawValue) return;
    const position = Number(rawValue);
    if (!Number.isFinite(position) || position < 0) return;
    const unit = entry.progress?.unit ?? this.defaultProgressUnit(entry.mediaItem.mediaType);
    await this.updateEntry(entry, {
      progress: entry.progress ? { ...entry.progress, position } : { position, unit },
    });
  }

  protected async updateProgressTotal(entry: LibraryEntry, event: Event): Promise<void> {
    const rawValue = (event.target as HTMLInputElement).value;
    if (!entry.progress && !rawValue) return;
    const total = rawValue ? Number(rawValue) : undefined;
    if (total !== undefined && (!Number.isFinite(total) || total < 0)) return;
    const progress: Progress = {
      position: entry.progress?.position ?? 0,
      unit: entry.progress?.unit ?? this.defaultProgressUnit(entry.mediaItem.mediaType),
      ...(total === undefined ? {} : { total }),
    };
    await this.updateEntry(entry, { progress });
  }

  protected async removeEntry(entry: LibraryEntry): Promise<void> {
    this.errorMessage.set('');
    try {
      await firstValueFrom(
        this.http.delete(`/api/library/${entry._id}`, { headers: this.authHeaders() }),
      );
      this.entries.update((current) => current.filter((saved) => saved._id !== entry._id));
    } catch (error) {
      this.errorMessage.set(this.messageFor(error));
    }
  }

  protected signOut(): void {
    this.storeToken('');
    this.token.set('');
    this.entries.set([]);
    this.results.set([]);
    this.userEmail.set('');
  }

  protected setAuthMode(mode: 'login' | 'register'): void {
    this.authMode.set(mode);
    this.errorMessage.set('');
  }

  protected changeLanguage(event: Event): void {
    const language = (event.target as HTMLSelectElement).value;
    if (language === 'en-US' || language === 'pt-BR') this.language.setLanguage(language);
  }

  protected changeStatusFilter(event: Event): void {
    this.selectedStatus = (event.target as HTMLSelectElement).value as 'all' | LibraryStatus;
  }

  protected openSearch(): void {
    this.errorMessage.set('');
    this.successMessage.set('');
    this.searchOpen.set(true);
    this.results.set([]);
    this.searchQuery = '';
  }

  protected closeSearch(): void {
    this.searchOpen.set(false);
    this.results.set([]);
  }

  protected statusLabel(status: LibraryStatus): string {
    const labels: Record<LibraryStatus, string> = {
      planning: this.copy().statusPlanning,
      in_progress: this.copy().statusInProgress,
      completed: this.copy().statusCompleted,
      paused: this.copy().statusPaused,
      dropped: this.copy().statusDropped,
    };
    return labels[status];
  }

  protected mediaTypeLabel(mediaType: MediaType): string {
    const labels: Record<MediaType, string> = {
      anime: this.copy().anime,
      manga: this.copy().manga,
      book: this.copy().books,
    };
    return labels[mediaType];
  }

  protected progressUnitLabel(unit: ProgressUnit): string {
    const labels: Record<ProgressUnit, string> = {
      episode: this.copy().episodes,
      chapter: this.copy().chapters,
      volume: this.copy().volumes,
      page: this.copy().pages,
    };
    return labels[unit];
  }

  protected trackEntry(_index: number, entry: LibraryEntry): string {
    return entry._id;
  }

  private async updateEntry(
    entry: LibraryEntry,
    update: { status?: LibraryStatus; progress?: Progress },
  ): Promise<void> {
    this.errorMessage.set('');
    try {
      const updated = await firstValueFrom(
        this.http.patch<LibraryEntry>(`/api/library/${entry._id}`, update, {
          headers: this.authHeaders(),
        }),
      );
      this.entries.update((current) => current.map((saved) => (saved._id === updated._id ? updated : saved)));
    } catch (error) {
      this.errorMessage.set(this.messageFor(error));
    }
  }

  private async restoreSession(): Promise<void> {
    try {
      const user = await firstValueFrom(
        this.http.get<{ id: string; email: string }>('/api/auth/me', {
          headers: this.authHeaders(),
        }),
      );
      this.userEmail.set(user.email);
      await this.loadLibrary();
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        this.signOut();
      } else {
        this.errorMessage.set(this.messageFor(error));
      }
    }
  }

  private defaultProgressUnit(mediaType: MediaType): ProgressUnit {
    if (mediaType === 'anime') return 'episode';
    if (mediaType === 'manga') return 'chapter';
    return 'page';
  }

  private authHeaders(): HttpHeaders {
    return new HttpHeaders({ Authorization: `Bearer ${this.token()}` });
  }

  private readToken(): string {
    if (!isPlatformBrowser(this.platformId)) return '';
    try {
      return this.document.defaultView?.localStorage.getItem('animelist-access-token') ?? '';
    } catch {
      return '';
    }
  }

  private storeToken(token: string): void {
    if (!isPlatformBrowser(this.platformId)) return;
    try {
      const storage = this.document.defaultView?.localStorage;
      if (!storage) return;
      if (token) storage.setItem('animelist-access-token', token);
      else storage.removeItem('animelist-access-token');
    } catch {
      this.errorMessage.set(this.copy().storageUnavailable);
    }
  }

  private messageFor(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 0) return this.copy().networkError;
      if (error.status === 400) return this.copy().invalidInput;
      if (error.status === 401 || error.status === 403) return this.copy().unauthorized;
      if (error.status === 404) return this.copy().notFound;
      if (error.status === 409) return this.copy().conflict;
      if (error.status === 502 || error.status === 503) return this.copy().catalogUnavailable;
    }
    return this.copy().requestFailed;
  }
}
