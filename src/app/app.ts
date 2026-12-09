// Shell that mounts the chat page and the developer panel.

import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { DevtoolsPanel } from './devtools-panel';

/** Root component. The router outlet renders the chat page. */
@Component({
  imports: [RouterOutlet, DevtoolsPanel],
  selector: 'app-root',
  templateUrl: './app.html',
})
/* v8 ignore next -- @preserve Empty root class; v8 reports a phantom branch on the declaration. */
export class App {}
