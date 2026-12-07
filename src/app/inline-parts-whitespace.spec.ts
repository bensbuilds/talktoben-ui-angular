import { NgTemplateOutlet } from '@angular/common';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

/**
 * Mirrors chat-page `#inlineParts`: text must use [textContent], not {{ }},
 * because Angular preserves template indentation around interpolations and
 * user bubbles use white-space: pre-wrap.
 */
@Component({
  selector: 'app-inline-parts-whitespace-probe',
  imports: [NgTemplateOutlet],
  template: `
    <p class="turn-text" id="probe">
      @for (line of lines; track $index; let last = $last) {
        <ng-container
          [ngTemplateOutlet]="inlineParts"
          [ngTemplateOutletContext]="{ parts: line }"
        />
        @if (!last) {
          <br />
        }
      }
    </p>
    <ng-template #inlineParts let-parts="parts">
      @for (part of parts; track $index) {
        @if (part.kind === 'text') {
          <span [textContent]="part.text"></span>
        } @else if (part.kind === 'code') {
          <code [textContent]="part.text"></code>
        } @else {
          <a [href]="part.href" [textContent]="part.label"></a>
        }
      }
    </ng-template>
  `,
  styles: [
    `
      .turn-text {
        white-space: pre-wrap;
      }
    `,
  ],
})
class InlinePartsWhitespaceProbe {
  lines = [
    [
      { kind: 'text' as const, text: 'See ' },
      { kind: 'code' as const, text: 'npm test' },
      { kind: 'text' as const, text: ' and ' },
      { kind: 'link' as const, href: '#x', label: 'link' },
      { kind: 'text' as const, text: '.' },
    ],
    [{ kind: 'text' as const, text: 'Next line' }],
  ];
}

describe('inlineParts whitespace', () => {
  it('does not paint template indentation as leading spaces under pre-wrap', async () => {
    await TestBed.configureTestingModule({
      imports: [InlinePartsWhitespaceProbe],
    }).compileComponents();
    const fixture = TestBed.createComponent(InlinePartsWhitespaceProbe);
    fixture.detectChanges();

    const probe = fixture.nativeElement.querySelector('#probe') as HTMLElement;
    expect(probe.textContent).toBe('See npm test and link.Next line');
  });
});
