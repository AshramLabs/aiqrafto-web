import { DOCUMENT } from '@angular/common';
import { Injectable, signal } from '@angular/core';
import { inject } from '@angular/core';
import { messages, type Locale, type MessageKey } from './messages';

@Injectable({ providedIn: 'root' })
export class LocaleStore {
  private readonly document = inject(DOCUMENT);
  readonly locale = signal<Locale>(this.initialLocale());

  constructor() {
    this.document.documentElement.lang = this.locale();
  }

  text(key: MessageKey, values?: Record<string, string | number>): string {
    let result: string = messages[this.locale()][key];
    for (const [name, value] of Object.entries(values ?? {})) {
      result = result.replaceAll(`{${name}}`, String(value));
    }
    return result;
  }

  setLocale(locale: Locale): void {
    this.locale.set(locale);
    this.document.documentElement.lang = locale;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem('aiqrafto-locale', locale);
      } catch {
        // The current selection still applies for this session.
      }
    }
  }

  private initialLocale(): Locale {
    if (typeof window === 'undefined') return 'de';
    try {
      return window.localStorage.getItem('aiqrafto-locale') === 'en' ? 'en' : 'de';
    } catch {
      return 'de';
    }
  }
}
