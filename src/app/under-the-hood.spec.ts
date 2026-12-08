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

  it('states how the stack was learned, tested, and deployed', () => {
    const text = fixture.nativeElement.textContent as string;
    const expected = [
      'Learning by building',
      "I built the TalkToBen chat interface in Next.js and Angular and implemented its API in Go and Python. The project gave me hands-on experience with languages and frameworks I'd used less, along with new tools for testing, deployment, and infrastructure.",
      'AI-assisted development',
      'I direct the implementation in Cursor, which generates and revises the code and tests. I used Cursor with the GitHub CLI to open pull requests and set up GitHub Actions workflows, and with the AWS CLI to provision and configure the infrastructure. Repository-specific skills files guide Cursor on coding conventions, testing expectations, and architectural boundaries. I make the design decisions and review the changes.',
      'Testing and verification',
      'I use unit and integration tests to check behavior, with coverage gates on both APIs. Schemathesis checks both APIs against the shared OpenAPI contract, and Playwright checks layout and chat behavior across both frontends. I also run accessibility checks on the chat interface.',
      'Build and deployment automation',
      "I use Terraform to define long-lived AWS resources and GitHub Actions to run tests, build the apps, and deploy each implementation independently. The Next.js frontend and both APIs run in containers on AWS ECS Express Mode, while CloudFront serves the Angular frontend as a static site. A separate pipeline publishes knowledge updates to S3, so I can update the chat's source material without redeploying the app.",
    ];
    for (const phrase of expected) {
      expect(text).toContain(phrase);
    }
  });

  it('closes the tip on Escape', () => {
    component.toggleTech('OpenAPI');
    fixture.detectChanges();

    component.onEscape();
    fixture.detectChanges();

    expect(component.openTechLabel).toBeNull();
  });
});
