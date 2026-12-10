// Visitor routes: the full page and the embed.

import { Routes } from '@angular/router';
import { ChatPage } from './chat-page';
import { RoleOverlayPage } from './role-overlay-page';

/** `/` is the full page. `/embed` is the same chat without the surrounding page. `/roles` creates an overlay. */
export const routes: Routes = [
  { path: '', component: ChatPage, data: { embed: false } },
  { path: 'embed', component: ChatPage, data: { embed: true } },
  { path: 'roles', component: RoleOverlayPage },
];
