// Slide a Technology Overview popup back inside the section.

import { AfterViewInit, Directive, ElementRef, inject, OnDestroy } from '@angular/core';

import { applyTooltipShift } from './tech-tip-placement';

/**
 * Keeps a tech-label popup inside the Technology Overview section and the viewport.
 * The popup is left-aligned to its label, so a label on the right would otherwise paint off screen.
 */
@Directive({
  selector: '[clampTechTip]',
})
export class ClampTechTip implements AfterViewInit, OnDestroy {
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly onResize = () => this.place();

  ngAfterViewInit(): void {
    this.place();
    window.addEventListener('resize', this.onResize);
  }

  ngOnDestroy(): void {
    window.removeEventListener('resize', this.onResize);
  }

  private place(): void {
    const item = this.host.nativeElement.closest('.hood-tech-item');
    if (!(item instanceof HTMLElement)) {
      return;
    }
    applyTooltipShift(item, this.host.nativeElement);
  }
}
