import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import {
  UnderTheHood,
  frontendIsActive,
  frontendLabel,
  outerRailX,
  roundedRoutePath,
  routeOnLeftFor,
} from './under-the-hood';

describe('UnderTheHood Technology Overview', () => {
  let fixture: ComponentFixture<UnderTheHood>;
  let component: UnderTheHood;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UnderTheHood],
    }).compileComponents();

    fixture = TestBed.createComponent(UnderTheHood);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('apiBackend', 'go');
    fixture.detectChanges();
  });

  it('keeps audience, backend, and theme on the embed link', () => {
    window.history.replaceState(
      null,
      '',
      '/?for=affirm-pba-growth&backend=python&theme=light&devtools=1',
    );
    try {
      const rendered = TestBed.createComponent(UnderTheHood);
      rendered.componentRef.setInput('apiBackend', 'go');
      rendered.detectChanges();

      const link = rendered.debugElement.query(By.css('a.hood-mono'));
      const anchor = link.nativeElement as HTMLAnchorElement;
      expect(anchor.getAttribute('href')).toBe(
        `${window.location.origin}/embed?for=affirm-pba-growth&backend=python&theme=light`,
      );
      expect(anchor.textContent?.trim()).toBe('/embed');
    } finally {
      window.history.replaceState(null, '', '/');
    }
  });

  it('explains why the API reference is not linked yet', () => {
    expect(fixture.debugElement.query(By.css('a[href="https://docs.talktoben.ai"]'))).toBeNull();
    const button = fixture.debugElement.query(By.css('button[aria-label^="API reference."]'));
    expect(button).toBeTruthy();
    button.nativeElement.click();
    fixture.detectChanges();
    const tip = fixture.debugElement.query(By.css('.hood-api-reference-tip'));
    expect(tip.nativeElement.textContent).toContain(
      'AWS needs to verify this account before CloudFront can serve it',
    );
    button.nativeElement.click();
    fixture.detectChanges();
    expect(fixture.debugElement.query(By.css('.hood-api-reference-tip'))).toBeNull();
  });

  it('pins the API reference note until Escape or an outside click', () => {
    vi.useFakeTimers();
    component.showApiReference();
    component.hideApiReferenceSoon();
    vi.advanceTimersByTime(100);
    expect(component.apiReferenceOpen).toBe(false);

    component.showApiReference();
    component.hideApiReferenceSoon();
    component.toggleApiReference();
    vi.advanceTimersByTime(100);
    expect(component.apiReferenceOpen).toBe(true);

    component.hideApiReferenceSoon();
    expect(component.apiReferenceOpen).toBe(true);

    const note = document.createElement('span');
    note.className = 'hood-api-reference';
    component.onDocumentPointerDown({ target: note } as unknown as Event);
    expect(component.apiReferenceOpen).toBe(true);

    component.onDocumentPointerDown({ target: document.body } as unknown as Event);
    expect(component.apiReferenceOpen).toBe(false);

    component.toggleApiReference();
    component.onEscape();
    expect(component.apiReferenceOpen).toBe(false);
    vi.useRealTimers();
  });

  it('exposes TalkToBen-specific summaries on tech pills', () => {
    const terraform = fixture.debugElement.query(By.css('button[aria-label^="Terraform."]'));
    expect(terraform).toBeTruthy();
    expect(terraform.nativeElement.getAttribute('aria-label')).toContain(
      'Provisions long-lived AWS resources in talktoben-infra.',
    );
  });

  it('offers hover and tap cues for Technology Overview labels', () => {
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Hover over a label to see how TalkToBen uses it.');
    expect(text).toContain('Tap a label to see how TalkToBen uses it.');
  });

  it('shows the summary when a tech pill is clicked', () => {
    const terraform = fixture.debugElement.query(By.css('button[aria-label^="Terraform."]'));
    terraform.nativeElement.click();
    fixture.detectChanges();

    const tip = fixture.debugElement.query(By.css('.hood-tech-tip'));
    expect(tip).toBeTruthy();
    expect(tip.nativeElement.textContent).toContain(
      'Provisions long-lived AWS resources in talktoben-infra.',
    );
    expect(component.openTechLabel).toBe('Terraform');
  });

  it('keeps a sticky tip open across focus then click', () => {
    component.showTech('SSE');
    expect(component.openTechLabel).toBe('SSE');

    component.toggleTech('SSE');
    expect(component.openTechLabel).toBe('SSE');

    component.toggleTech('SSE');
    expect(component.openTechLabel).toBeNull();
  });

  it('closes the tip on Escape', () => {
    component.toggleTech('OpenAPI');
    fixture.detectChanges();

    component.onEscape();
    fixture.detectChanges();

    expect(component.openTechLabel).toBeNull();
  });

  it('names the active frontend and draws nothing until the diagram is measured', () => {
    expect(frontendLabel('next')).toBe('Next.js');
    expect(frontendLabel('angular')).toBe('Angular');
    expect(routeOnLeftFor('next')).toBe(true);
    expect(routeOnLeftFor('angular')).toBe(false);
    expect(outerRailX(400, true)).toBe(1);
    expect(outerRailX(400, false)).toBe(399);
    expect(frontendIsActive('angular')).toBe(true);
    expect(frontendIsActive('next')).toBe(false);
    expect(component.routeOnLeft).toBe(false);
    expect(component.backendOnLeft).toBe(true);
    expect(component.stackPoints).toBe('');
    expect(component.stackArrow).toBe('');
    expect(component.aiSolidPoints).toBe('');
    expect(component.aiDashedPoints).toBe('');
    expect(component.aiJunction).toBeNull();
    expect(component.aiLeftArrow).toBe('');
    expect(component.aiRightArrow).toBe('');
    expect(component.aiTimingAnchor).toBeNull();
    expect(roundedRoutePath('')).toBe('');
    expect(roundedRoutePath('0,0')).toBe('');
    expect(roundedRoutePath('0,0 40,0')).toBe('M 0 0 L 40 0');
    expect(roundedRoutePath('0,0 0,0 40,0')).toContain('L 0 0');
    expect(roundedRoutePath('0,0 40,0 40,40')).toContain('Q 40 0');
  });

  it('draws the Go route on the left and the Python route on the right', () => {
    component.stackWidth = 0;
    component.stackHeight = 220;
    expect(component.stackPoints).toBe('');
    component.stackWidth = 400;
    component.stackHeight = 0;
    expect(component.stackPoints).toBe('');
    component.stackHeight = 40;
    expect(component.stackPoints).toBe('');
    expect(component.stackArrow).toBe('');

    component.aiWidth = 0;
    component.aiHeight = 80;
    expect(component.aiSolidPoints).toBe('');
    component.aiWidth = 400;
    component.aiHeight = 26;
    expect(component.aiSolidPoints).toBe('');
    expect(component.aiDashedPoints).toBe('');
    expect(component.aiJunction).toBeNull();
    expect(component.aiLeftArrow).toBe('');
    expect(component.aiRightArrow).toBe('');

    component.stackHeight = 220;
    component.aiHeight = 80;
    expect(component.stackPoints.split(' ')).toHaveLength(6);
    expect(component.stackArrow.split(' ')).toHaveLength(3);
    expect(component.aiSolidPoints.split(' ')).toHaveLength(2);
    expect(component.aiDashedPoints.split(' ')).toHaveLength(3);
    expect(component.aiJunction).not.toBeNull();
    expect(component.aiTimingAnchor?.x).toBeGreaterThan(component.aiJunction?.x ?? 0);
    fixture.detectChanges();
    expect(component.aiLeftArrow.split(' ')).toHaveLength(3);
    expect(component.aiRightArrow.split(' ')).toHaveLength(3);
    expect(component.pythonBackend).toBe(false);
    expect(component.activeStackLabel).toBe('Active stack: Angular → Go');
    expect(component.frontendCards.map((card) => card.active)).toEqual([false, true]);

    fixture.componentRef.setInput('apiBackend', 'python');
    fixture.detectChanges();
    expect(component.backendOnLeft).toBe(false);
    expect(component.pythonBackend).toBe(true);
    expect(component.activeStackLabel).toBe('Active stack: Angular → Python');
    expect(component.backendCards.find((card) => card.logo === 'python')?.active).toBe(true);
    expect(component.whoisbenHref).toContain('backend=python');
    expect(component.aiCards.every((card) => card.active === false)).toBe(true);
    const s3 = component.aiCards.find((card) => card.logo === 'aws');
    expect(s3?.subtitle).toBe('Knowledge bundle storage');
    expect(component.aiTimingAnchor?.x).toBe(component.aiJunction?.x);
    expect(component.aiSolidPoints.split(' ')).toHaveLength(4);
    expect(component.aiDashedPoints.split(' ')).toHaveLength(2);
    expect(component.stackPoints.split(' ')).toHaveLength(6);
    expect(component.stackArrow.split(' ')).toHaveLength(3);
  });

  it('remeasures the route when the page scrolls', () => {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      frames.push(callback);
      return frames.length;
    });
    vi.stubGlobal('cancelAnimationFrame', () => undefined);
    window.dispatchEvent(new Event('scroll'));
    window.dispatchEvent(new Event('scroll'));
    expect(frames).toHaveLength(1);
    frames[0]?.(0);

    let cancelled = 0;
    vi.stubGlobal('requestAnimationFrame', () => 4);
    vi.stubGlobal('cancelAnimationFrame', () => {
      cancelled += 1;
    });
    window.dispatchEvent(new Event('scroll'));
    component.ngOnDestroy();
    expect(cancelled).toBe(1);
    vi.unstubAllGlobals();
  });

  it('measures before the view exists, on resize, and at odd and even screen scales', () => {
    const previousScale = window.devicePixelRatio;
    const observers: ResizeObserverCallback[] = [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: ResizeObserverCallback) {
          observers.push(callback);
        }
        observe(): void {}
        disconnect(): void {}
      },
    );

    const early = TestBed.createComponent(UnderTheHood);
    early.componentRef.setInput('apiBackend', 'go');
    early.componentInstance.ngAfterViewInit();
    early.detectChanges();
    observers.at(-1)?.([], {} as ResizeObserver);

    Object.defineProperty(window, 'devicePixelRatio', { configurable: true, value: 3 });
    early.componentInstance.ngAfterViewInit();
    early.componentInstance.stackWidth = 400;
    early.componentInstance.stackHeight = 220;
    expect(early.componentInstance.routeStroke).toBe(5 / 3);
    expect(early.componentInstance.stackPoints.split(' ')).toHaveLength(6);

    Object.defineProperty(window, 'devicePixelRatio', { configurable: true, value: 0 });
    early.componentInstance.ngAfterViewInit();
    early.componentInstance.stackWidth = 400;
    early.componentInstance.stackHeight = 220;
    expect(early.componentInstance.routeStroke).toBe(2);
    expect(early.componentInstance.stackPoints.split(' ')).toHaveLength(6);
    early.destroy();

    vi.stubGlobal('ResizeObserver', undefined);
    const plain = TestBed.createComponent(UnderTheHood);
    plain.componentRef.setInput('apiBackend', 'go');
    plain.componentInstance.ngAfterViewInit();
    plain.detectChanges();
    plain.destroy();

    Object.defineProperty(window, 'devicePixelRatio', {
      configurable: true,
      value: previousScale,
    });
    vi.unstubAllGlobals();
  });

  it('drops a hover tip after a short delay unless the tip was pinned', () => {
    vi.useFakeTimers();
    component.showTech('Terraform');
    component.hideTechSoon();
    vi.advanceTimersByTime(100);
    expect(component.openTechLabel).toBeNull();

    component.showTech('Angular');
    component.hideTechSoon();
    component.toggleTech('Angular');
    vi.advanceTimersByTime(100);
    expect(component.openTechLabel).toBe('Angular');

    component.hideTechSoon();
    expect(component.openTechLabel).toBe('Angular');
    vi.useRealTimers();
  });

  it('ignores an outside click until a tip is pinned, then closes it', () => {
    component.onDocumentPointerDown(new Event('pointerdown'));
    expect(component.openTechLabel).toBeNull();

    component.toggleTech('Terraform');
    component.onDocumentPointerDown({ target: 'text' } as unknown as Event);
    expect(component.openTechLabel).toBe('Terraform');

    const pill = document.createElement('button');
    pill.className = 'hood-tech-item';
    component.onDocumentPointerDown({ target: pill } as unknown as Event);
    expect(component.openTechLabel).toBe('Terraform');

    component.onDocumentPointerDown({ target: document.body } as unknown as Event);
    expect(component.openTechLabel).toBeNull();
  });

  it('opens the developer panel from the diagram', () => {
    component.openDeveloperTools();
    component.techTipId('Amazon S3');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    document.dispatchEvent(new Event('pointerdown', { bubbles: true }));
  });
});
