import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { DevtoolsPanel } from './devtools-panel';

@Component({
  imports: [RouterOutlet, DevtoolsPanel],
  selector: 'app-root',
  templateUrl: './app.html',
})
export class App {}
