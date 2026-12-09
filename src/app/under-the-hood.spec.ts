import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { UnderTheHood } from './under-the-hood';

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
});
