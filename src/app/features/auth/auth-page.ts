import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { LocaleStore } from '../../core/i18n/locale.store';
import type { Locale, MessageKey } from '../../core/i18n/messages';
import { SessionStore } from '../../core/session/session.store';

@Component({
  selector: 'app-auth-page',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './auth-page.html',
  styleUrl: './auth-page.scss',
})
export class AuthPage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly session = inject(SessionStore);
  protected readonly locale = inject(LocaleStore);
  protected readonly mode = toSignal(
    this.route.data.pipe(map((data) => (data['mode'] === 'register' ? 'register' : 'login'))),
    { initialValue: this.route.snapshot.data['mode'] === 'register' ? 'register' : 'login' },
  );
  protected readonly isRegister = computed(() => this.mode() === 'register');
  protected readonly busy = signal(false);
  protected readonly errorKey = signal<MessageKey | null>(null);

  protected readonly form = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email, Validators.maxLength(254)],
    }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(12), Validators.maxLength(128)],
    }),
  });

  protected setLocale(locale: Locale): void {
    this.locale.setLocale(locale);
  }

  protected async submit(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.busy()) return;

    this.busy.set(true);
    this.errorKey.set(null);
    const { email, password } = this.form.getRawValue();
    try {
      if (this.isRegister()) {
        await this.session.register(email, password);
      } else {
        await this.session.login(email, password);
      }
      await this.router.navigateByUrl('/models');
    } catch (error) {
      this.errorKey.set(this.errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  private errorMessage(error: unknown): MessageKey {
    if (!(error instanceof HttpErrorResponse)) return 'authError';
    if (error.status === 401) return 'authCredentials';
    if (error.status === 409) return 'authConflict';
    if (error.status === 429) return 'rateLimited';
    return 'authError';
  }
}
