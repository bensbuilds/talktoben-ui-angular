import { ChangeDetectorRef } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import {
  UnderTheHood,
  frontendIsActive,
  frontendLabel,
  isPhoneDiagram,
  outerRailX,
  phoneDiagramRoutes,
  readPhoneRoutes,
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

  it('keeps Switch beside the link that opens that service', () => {
    const badges = fixture.debugElement.queryAll(By.css('.hood-card-badge-switch'));
    expect(badges.length).toBeGreaterThan(0);
    for (const badge of badges) {
      const card = badge.parent?.nativeElement as HTMLElement;
      expect(card.classList.contains('hood-card')).toBe(true);
      const link = card.querySelector('a.hood-card-heading');
      expect(link?.getAttribute('href')).toBeTruthy();
      expect(badge.nativeElement.closest('a')).toBeNull();
    }
  });

  it('links the OpenAPI card to the API reference', () => {
    const link = fixture.debugElement.query(By.css('a[href="https://docs.talktoben.ai"]'));
    expect(link).toBeTruthy();
    expect((link.nativeElement as HTMLAnchorElement).textContent).toContain('API reference');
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

    const origin = { left: 0, top: 0, width: 360, height: 900 };
    const frontend = { left: 12, top: 40, width: 336, height: 120 };
    const python = { left: 12, top: 520, width: 336, height: 120 };
    const openai = { left: 12, top: 700, width: 160, height: 100 };
    const s3 = { left: 188, top: 700, width: 160, height: 100 };
    const direct = phoneDiagramRoutes(origin, 6, frontend, python, openai, s3);
    expect(direct?.stack.startsWith('348,100')).toBe(true);
    expect(direct?.stack.endsWith('354,556')).toBe(true);
    expect(direct?.stackArrow).toBe('354,551 354,561 347,556');
    expect(direct?.solid.startsWith('348,620')).toBe(true);
    expect(direct !== null && direct.timingX > direct.junctionX).toBe(true);
    const straight = phoneDiagramRoutes(origin, 6, frontend, python, openai, s3, true);
    expect(straight?.stack.endsWith('354,580')).toBe(true);
    expect(straight?.stackArrow).toBe('354,575 354,585 347,580');
    expect(straight?.solid).toBe('219,640 219,673 92,673 92,693');
    expect(straight?.dashed).toBe('219,673 219,693');
    expect(straight?.junctionX).toBe(219);
    expect(straight?.timingOneLine).toBe(false);
    const go = { left: 12, top: 360, width: 336, height: 110 };
    const around = phoneDiagramRoutes(origin, 6, frontend, go, openai, s3);
    expect(around?.stack.endsWith('354,393')).toBe(true);
    expect(around?.stackArrow).toBe('354,388 354,398 347,393');
    expect(around?.solid.startsWith('348,450')).toBe(true);
    expect(
      around !== null && around.stackArrowTip < Number(around.solid.split(' ')[0]?.split(',')[1]),
    ).toBe(true);
    const roomy = phoneDiagramRoutes(origin, 4, frontend, go, openai, s3);
    expect(roomy?.stack.endsWith('355,393')).toBe(true);
    expect(roomy?.stackArrow).toBe('355,388 355,398 348,393');
    expect(roomy?.solid.startsWith('348,450 356,450')).toBe(true);
    const low = { ...go, height: 40 };
    expect(
      phoneDiagramRoutes(origin, 4, frontend, low, openai, s3)?.solid.startsWith('348,384'),
    ).toBe(true);
    const tiny = { ...go, height: 15 };
    expect(
      phoneDiagramRoutes(origin, 4, frontend, tiny, openai, s3)?.solid.startsWith('348,373'),
    ).toBe(true);
    expect(
      phoneDiagramRoutes(origin, 6, { ...frontend, height: 0 }, python, openai, s3),
    ).toBeNull();
    expect(phoneDiagramRoutes(origin, 6, { ...frontend, top: 800 }, python, openai, s3)).toBeNull();
    expect(
      phoneDiagramRoutes(origin, 6, frontend, { ...python, top: 680, height: 40 }, openai, s3),
    ).toBeNull();

    const originalMatch = window.matchMedia;
    Reflect.deleteProperty(window, 'matchMedia');
    expect(isPhoneDiagram()).toBe(false);
    window.matchMedia = ((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
      dispatchEvent() {
        return false;
      },
    })) as typeof window.matchMedia;
    expect(isPhoneDiagram()).toBe(false);
    window.matchMedia = ((query: string) => ({
      matches: query.includes('639'),
      media: query,
      onchange: null,
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
      dispatchEvent() {
        return false;
      },
    })) as typeof window.matchMedia;
    expect(isPhoneDiagram()).toBe(true);
    const diagram = document.createElement('div');
    expect(readPhoneRoutes(null, true, 'angular', 'python')).toBeNull();
    expect(readPhoneRoutes(diagram, false, 'angular', 'python')).toBeNull();
    expect(readPhoneRoutes(diagram, true, 'angular', 'python')).toBeNull();
    const place = (name: string, left: number, top: number, width: number, height: number) => {
      const card = document.createElement('div');
      card.dataset['diagramCard'] = name;
      card.getBoundingClientRect = () =>
        ({
          left,
          top,
          width,
          height,
          right: left + width,
          bottom: top + height,
          x: left,
          y: top,
          toJSON() {
            return {};
          },
        }) as DOMRect;
      diagram.append(card);
    };
    place('angular', 12, 180, 336, 120);
    place('go', 12, 360, 336, 110);
    place('python', 12, 520, 336, 120);
    place('openai', 12, 700, 160, 100);
    place('s3', 188, 700, 160, 100);
    diagram.getBoundingClientRect = () =>
      ({
        left: 0,
        top: 0,
        width: 360,
        height: 900,
        right: 360,
        bottom: 900,
        x: 0,
        y: 0,
        toJSON() {
          return {};
        },
      }) as DOMRect;
    document.body.append(diagram);
    expect(readPhoneRoutes(diagram, true, 'angular', 'python')?.stack).toContain('348,580');
    expect(readPhoneRoutes(diagram, true, 'angular', 'go')?.solid).toContain('348,450 348,450');
    diagram.remove();
    window.matchMedia = originalMatch;

    component.phoneRoute = {
      stack: '0,0 10,0',
      stackArrow: '0,0 1,0 0,1',
      stackArrowX: 10,
      stackArrowTip: 20,
      solid: '0,0 10,0',
      dashed: '0,0 10,0',
      solidArrowX: 4,
      solidArrowTip: 30,
      dashedArrowX: 16,
      dashedArrowTip: 30,
      junctionX: 10,
      junctionY: 24,
      timingX: 14,
      timingY: 24,
      straightS3: false,
      timingOneLine: false,
    };
    fixture.detectChanges();
    expect(component.arrowFor(10, 20)).toBe('5,13 15,13 10,20');
    fixture.componentRef.setInput('apiBackend', 'python');
    component.ngAfterViewInit();
    expect(component.phoneRoute).toBeNull();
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
    expect(component.aiTimingOnOneLine).toBe(false);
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
    expect(component.aiTimingOnOneLine).toBe(false);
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
    const jointX = component.aiJunction?.x ?? 0;
    const jointY = component.aiJunction?.y ?? 0;
    expect(jointX).toBe(219);
    expect(component.aiTimingAnchor?.x).toBe(jointX);
    expect(component.aiTimingOnOneLine).toBe(true);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.hood-ai-timing-beside')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.hood-ai-timing-wrap')).toBeFalsy();
    const base = jointY + component.routeLeg - 7;
    expect(component.aiDashedPoints).toBe(`${jointX},${jointY} ${jointX},${base}`);
    const s3Tip = component.aiRightArrow.split(' ').at(-1);
    expect(Number(s3Tip?.split(',')[0])).toBe(jointX);
    expect(component.aiSolidPoints.split(' ')).toHaveLength(4);
    expect(component.aiDashedPoints.split(' ')).toHaveLength(2);
    expect(component.stackPoints.split(' ')).toHaveLength(6);
    expect(component.stackArrow.split(' ')).toHaveLength(3);
    component.aiWidth = 800;
    expect(component.aiJunction?.x).toBe(602);
    expect(component.aiTimingOnOneLine).toBe(true);
    fixture.componentRef.injector.get(ChangeDetectorRef).detectChanges();
    expect(fixture.nativeElement.querySelector('.hood-ai-timing-beside')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.hood-ai-timing-wrap')).toBeFalsy();
    component.aiWidth = 240;
    expect(component.aiJunction?.x).toBe(136);
    expect(component.aiTimingOnOneLine).toBe(false);
    fixture.componentRef.injector.get(ChangeDetectorRef).detectChanges();
    expect(fixture.nativeElement.querySelector('.hood-ai-timing-wrap')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.hood-ai-timing-beside')).toBeFalsy();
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
