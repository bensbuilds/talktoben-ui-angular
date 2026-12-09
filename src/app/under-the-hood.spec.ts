import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import {
  UnderTheHood,
  columnForFrontend,
  columnIsLeft,
  columnIsRight,
  frontendIsActive,
  frontendLabel,
  oppositeColumn,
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
    const url = new URL(window.location.href);
    url.search = '?for=affirm-pba-growth&backend=python&theme=light&devtools=1';
    window.history.replaceState(null, '', url);
    try {
      const rendered = TestBed.createComponent(UnderTheHood);
      rendered.componentRef.setInput('apiBackend', 'go');
      rendered.detectChanges();

      const link = rendered.debugElement.query(By.css('a.hood-mono'));
      const anchor = link.nativeElement as HTMLAnchorElement;
      expect(anchor.getAttribute('href')).toBe(
        '/embed?for=affirm-pba-growth&backend=python&theme=light',
      );
      expect(anchor.textContent?.trim()).toBe(
        '/embed?for=affirm-pba-growth&backend=python&theme=light',
      );
    } finally {
      const restored = new URL(window.location.href);
      restored.search = '';
      window.history.replaceState(null, '', restored);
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

  it('places Next.js on the left and Angular on the right', () => {
    expect(columnForFrontend('next')).toBe(50);
    expect(columnForFrontend('angular')).toBe(150);
    expect(oppositeColumn(50)).toBe(150);
    expect(oppositeColumn(150)).toBe(50);
    expect(columnIsLeft(50)).toBe(true);
    expect(columnIsLeft(150)).toBe(false);
    expect(columnIsRight(150)).toBe(true);
    expect(columnIsRight(50)).toBe(false);
    expect(frontendLabel('next')).toBe('Next.js');
    expect(frontendLabel('angular')).toBe('Angular');
    expect(frontendIsActive('angular')).toBe(true);
    expect(frontendIsActive('next')).toBe(false);
  });

  it('marks the Go stack active and the Python stack when that backend is selected', () => {
    expect(component.feX).toBe(150);
    expect(component.beX).toBe(50);
    expect(component.crossActive).toBe(true);
    expect(component.idleFeX).toBe(50);
    expect(component.idleBeX).toBe(150);
    expect(component.leftRailActive).toBe(false);
    expect(component.rightRailActive).toBe(true);
    expect(component.pythonBackend).toBe(false);
    expect(component.activeStackLabel).toContain('Angular');
    expect(component.activeStackLabel).toContain('Go');
    expect(component.frontendCards.map((card) => card.active)).toEqual([false, true]);

    fixture.componentRef.setInput('apiBackend', 'python');
    fixture.detectChanges();
    expect(component.beX).toBe(150);
    expect(component.crossActive).toBe(false);
    expect(component.idleBeX).toBe(50);
    expect(component.pythonBackend).toBe(true);
    expect(component.activeStackLabel).toContain('Python');
    expect(component.backendCards.find((card) => card.logo === 'python')?.active).toBe(true);
    expect(component.whoisbenHref).toContain('backend=python');
    expect(component.aiCards.every((card) => card.active === false)).toBe(true);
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
