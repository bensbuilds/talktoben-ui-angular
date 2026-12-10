import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RoleOverlayPage } from './role-overlay-page';

function sse(id: string): Response {
  const body =
    `event: progress\ndata: ${JSON.stringify({ step: 'check', label: 'Checking the link' })}\n\n` +
    `event: done\ndata: ${JSON.stringify({ id, label: 'Example — Role', company: 'Example' })}\n\n`;
  return new Response(body, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
}

describe('RoleOverlayPage', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RoleOverlayPage],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('asks for a link before calling the API', async () => {
    const fixture = TestBed.createComponent(RoleOverlayPage);
    fixture.detectChanges();
    await fixture.componentInstance.onSubmit(new Event('submit'));
    fixture.detectChanges();
    expect(fixture.componentInstance.error()).toContain('https link');
    expect(fixture.nativeElement.textContent).toContain('https link');
    const sheet = fixture.nativeElement.querySelector('a[href*="docs.google.com/spreadsheets"]');
    expect(sheet?.textContent).toBe('job applications');
  });

  it('renders an in-progress step and the finished step', () => {
    const fixture = TestBed.createComponent(RoleOverlayPage);
    const page = fixture.componentInstance;
    page.running.set(true);
    page.steps.set([{ step: 'check', label: 'Checking the link', status: 'active' }]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Creating overlay');
    expect(fixture.nativeElement.textContent).toContain('Checking the link');
    page.running.set(false);
    page.steps.set([{ step: 'check', label: 'Checking the link', status: 'done' }]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Create overlay');
  });

  it('shows progress and opens the overlay', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(sse('role-1')));
    const fixture = TestBed.createComponent(RoleOverlayPage);
    const router = TestBed.inject(Router);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    fixture.componentInstance.url.set('https://example.com/jobs/1');
    await fixture.componentInstance.onSubmit(new Event('submit'));
    expect(fixture.componentInstance.steps().map((step) => step.label)).toContain(
      'Checking the link',
    );
    expect(router.navigateByUrl).toHaveBeenCalledWith('/?for=role-1');
    expect(fixture.componentInstance.running()).toBe(false);
    vi.unstubAllGlobals();
  });

  it('shows a create failure and ignores a second submit while one is running', async () => {
    let resolveFetch: (response: Response) => void = () => undefined;
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(
        () =>
          new Promise<Response>((resolve) => {
            resolveFetch = resolve;
          }),
      ),
    );
    const page = TestBed.createComponent(RoleOverlayPage).componentInstance;
    page.url.set('https://example.com/jobs/1');
    const first = page.onSubmit(new Event('submit'));
    await Promise.resolve();
    await page.onSubmit(new Event('submit'));
    resolveFetch(new Response('no', { status: 500 }));
    await first;
    expect(page.error()).toContain('could not be created');

    vi.stubGlobal('fetch', vi.fn().mockRejectedValue('nope'));
    page.url.set('https://example.com/jobs/2');
    await page.onSubmit(new Event('submit'));
    expect(page.error()).toContain('could not be created');
    vi.unstubAllGlobals();
  });
});
