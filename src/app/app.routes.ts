import { Routes } from '@angular/router';
import { ChatPage } from './chat-page';

export const routes: Routes = [
  { path: '', component: ChatPage, data: { embed: false } },
  { path: 'embed', component: ChatPage, data: { embed: true } },
];
