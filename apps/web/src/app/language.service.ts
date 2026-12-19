import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { afterNextRender, inject, Injectable, PLATFORM_ID, signal } from '@angular/core';
import enUs from '../assets/i18n/en-US.json';
import ptBr from '../assets/i18n/pt-BR.json';

export type AppLanguage = 'en-US' | 'pt-BR';
export type AppCopy = typeof enUs;

@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly document = inject(DOCUMENT);
  private readonly texts: Record<AppLanguage, AppCopy> = {
    'en-US': enUs,
    'pt-BR': ptBr,
  };
  readonly current = signal<AppLanguage>('en-US');
  readonly copy = signal<AppCopy>(this.texts[this.current()]);

  constructor() {
    this.document.documentElement.lang = this.current();
    this.document.title = this.copy().pageTitle;
    afterNextRender(() => this.setLanguage(this.detectLanguage()));
  }

  setLanguage(language: AppLanguage): void {
    this.current.set(language);
    this.copy.set(this.texts[language]);
    this.document.documentElement.lang = language;
    this.document.title = this.copy().pageTitle;
    if (isPlatformBrowser(this.platformId)) {
      try {
        this.document.defaultView?.localStorage.setItem('animelist-language', language);
      } catch {
        // The current selection still applies for this page when storage is disabled.
      }
    }
  }

  private detectLanguage(): AppLanguage {
    if (!isPlatformBrowser(this.platformId)) return 'en-US';
    try {
      const savedLanguage = this.document.defaultView?.localStorage.getItem('animelist-language');
      if (savedLanguage === 'en-US' || savedLanguage === 'pt-BR') return savedLanguage;
    } catch {
      // Fall back to the browser's locale if local storage is unavailable.
    }
    const browserLanguage =
      this.document.defaultView?.navigator.languages?.[0] ??
      this.document.defaultView?.navigator.language ??
      '';
    return browserLanguage.toLowerCase().startsWith('pt') ? 'pt-BR' : 'en-US';
  }
}
