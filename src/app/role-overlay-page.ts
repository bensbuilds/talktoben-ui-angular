// Form that creates a role overlay from a job posting and opens the chat.

import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { apiBaseFor, resolveApiBackend } from './api-backend';
import { environment } from '../environments/environment';
import {
  completeRoleOverlaySteps,
  createRoleOverlay,
  noteRoleOverlayProgress,
  roleOverlayErrorMessage,
  roleOverlayPath,
  type RoleOverlayStepView,
} from './role-overlay';

/** Form that creates a role overlay and opens the chat for it. */
@Component({
  selector: 'app-role-overlay-page',
  templateUrl: './role-overlay-page.html',
  styleUrl: './role-overlay-page.css',
})
export class RoleOverlayPage {
  private readonly router = inject(Router);
  private readonly apiBase = apiBaseFor(
    resolveApiBackend(window.location.search, environment.pythonApiBaseUrl),
    { go: environment.apiBaseUrl, python: environment.pythonApiBaseUrl },
  );

  readonly url = signal('');
  readonly steps = signal<RoleOverlayStepView[]>([]);
  readonly error = signal('');
  readonly running = signal(false);

  async onSubmit(event: Event): Promise<void> {
    event.preventDefault();
    if (this.running()) {
      return;
    }
    const postingUrl = this.url().trim();
    this.error.set('');
    this.steps.set([]);
    if (!postingUrl) {
      this.error.set('Enter an https link to a job posting.');
      return;
    }
    this.running.set(true);
    try {
      const result = await createRoleOverlay(this.apiBase, postingUrl, (step) => {
        this.steps.update((current) => noteRoleOverlayProgress(current, step));
      });
      this.steps.update((current) => completeRoleOverlaySteps(current));
      await this.router.navigateByUrl(roleOverlayPath(result.id));
    } catch (caught) {
      this.error.set(roleOverlayErrorMessage(caught));
    } finally {
      this.running.set(false);
    }
  }
}
