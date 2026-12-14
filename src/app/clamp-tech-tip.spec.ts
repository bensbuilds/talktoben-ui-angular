import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ClampTechTip } from './clamp-tech-tip';

function rect(left: number, right: number): DOMRect {
  const width = right - left;
  return {
    x: left,
    y: 0,
    width,
    height: 24,
    top: 0,
    right,
    bottom: 24,
    left,
    toJSON() {
      return {};
    },
  } as DOMRect;
}

@Component({
  imports: [ClampTechTip],
  template: `
    <div id="loose" clampTechTip></div>
    <div id="section" data-region="hood-tech">
      <div id="item" class="hood-tech-item">
        <div id="tip" clampTechTip>DynamoDB</div>
      </div>
    </div>
  `,
})
class Host {}

describe('ClampTechTip', () => {
  let fixture: ComponentFixture<Host>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function setup(anchorLeft: number): { tip: HTMLElement; loose: HTMLElement } {
    window.innerWidth = 800;
    fixture = TestBed.createComponent(Host);
    const section = fixture.nativeElement.querySelector('#section') as HTMLElement;
    const item = fixture.nativeElement.querySelector('#item') as HTMLElement;
    const tip = fixture.nativeElement.querySelector('#tip') as HTMLElement;
    vi.spyOn(section, 'getBoundingClientRect').mockReturnValue(rect(0, 400));
    vi.spyOn(item, 'getBoundingClientRect').mockReturnValue(rect(anchorLeft, anchorLeft + 80));
    vi.spyOn(tip, 'offsetWidth', 'get').mockReturnValue(256);
    fixture.detectChanges();
    return {
      tip,
      loose: fixture.nativeElement.querySelector('#loose') as HTMLElement,
    };
  }

  it('slides a right-edge popup into the section and ignores a tip with no label', () => {
    const { tip, loose } = setup(200);
    expect(tip.style.transform).toBe('translateX(-64px)');
    expect(loose.style.transform).toBe('');
  });

  it('places again on resize and removes the listener when destroyed', () => {
    const { tip } = setup(200);
    const item = fixture.nativeElement.querySelector('#item') as HTMLElement;
    vi.spyOn(item, 'getBoundingClientRect').mockReturnValue(rect(16, 96));
    window.dispatchEvent(new Event('resize'));
    expect(tip.style.transform).toBe('');

    const remove = vi.spyOn(window, 'removeEventListener');
    fixture.destroy();
    expect(remove).toHaveBeenCalledWith('resize', expect.any(Function));
  });
});
