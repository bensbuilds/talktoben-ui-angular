/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  applyTooltipShift,
  shiftTooltipIntoBounds,
  tooltipClampBounds,
} from './tech-tip-placement';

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

describe('shiftTooltipIntoBounds', () => {
  it('leaves a popup that already fits on the label', () => {
    expect(shiftTooltipIntoBounds(0, 100, { left: 0, right: 400 })).toEqual({
      shift: 0,
      maxWidth: null,
    });
  });

  it('slides a popup left when the label sits on the right', () => {
    expect(shiftTooltipIntoBounds(200, 256, { left: 0, right: 400 })).toEqual({
      shift: -64,
      maxWidth: null,
    });
  });

  it('slides a popup right when the label sits past the left edge', () => {
    expect(shiftTooltipIntoBounds(-20, 50, { left: 0, right: 400 })).toEqual({
      shift: 28,
      maxWidth: null,
    });
  });

  it('shrinks a popup that is wider than the section', () => {
    expect(shiftTooltipIntoBounds(40, 256, { left: 0, right: 100 })).toEqual({
      shift: -32,
      maxWidth: 84,
    });
  });

  it('uses the raw edges when the section is narrower than the padding', () => {
    expect(shiftTooltipIntoBounds(5, 50, { left: 0, right: 10 })).toEqual({
      shift: -5,
      maxWidth: 10,
    });
  });

  it('rounds a fractional shift and treats an inverted box as empty', () => {
    expect(shiftTooltipIntoBounds(200.4, 100, { left: 0, right: 250 })).toEqual({
      shift: -58,
      maxWidth: null,
    });
    expect(shiftTooltipIntoBounds(0, 10, { left: 10, right: 0 })).toEqual({
      shift: 10,
      maxWidth: 0,
    });
  });
});

describe('tooltipClampBounds', () => {
  afterEach(() => {
    document.body.replaceChildren();
    vi.restoreAllMocks();
    Reflect.deleteProperty(document.documentElement, 'clientWidth');
  });

  it('uses the viewport when nothing else has a box', () => {
    window.innerWidth = 390;
    const anchor = document.createElement('span');
    document.body.append(anchor);

    expect(tooltipClampBounds(anchor)).toEqual({ left: 0, right: 390 });
  });

  it('prefers the Technology Overview section, and ignores a zero-width one', () => {
    window.innerWidth = 800;
    const section = document.createElement('div');
    section.setAttribute('data-region', 'hood-tech');
    const anchor = document.createElement('span');
    section.append(anchor);
    document.body.append(section);
    vi.spyOn(section, 'getBoundingClientRect').mockReturnValue(rect(16, 360));

    expect(tooltipClampBounds(anchor)).toEqual({ left: 16, right: 360 });

    vi.spyOn(section, 'getBoundingClientRect').mockReturnValue(rect(0, 0));
    expect(tooltipClampBounds(anchor)).toEqual({ left: 0, right: 800 });
  });

  it('also stops at an ancestor that clips overflow', () => {
    window.innerWidth = 800;
    const clip = document.createElement('div');
    clip.style.overflowX = 'hidden';
    const anchor = document.createElement('span');
    clip.append(anchor);
    document.body.append(clip);
    vi.spyOn(clip, 'getBoundingClientRect').mockReturnValue(rect(20, 500));
    Object.defineProperty(clip, 'clientWidth', { configurable: true, value: 180 });

    expect(tooltipClampBounds(anchor)).toEqual({ left: 20, right: 200 });
  });

  it('ignores a clipping ancestor with no box, and keeps a positive viewport width', () => {
    const clip = document.createElement('div');
    clip.style.overflowX = 'auto';
    const anchor = document.createElement('span');
    clip.append(anchor);
    document.body.append(clip);
    vi.spyOn(clip, 'getBoundingClientRect').mockReturnValue(rect(40, 40));
    Object.defineProperty(clip, 'clientWidth', { configurable: true, value: 0 });
    Object.defineProperty(document.documentElement, 'clientWidth', {
      configurable: true,
      get: () => 640,
    });

    expect(tooltipClampBounds(anchor)).toEqual({ left: 0, right: 640 });
  });

  it('collapses an impossible intersection to the left edge', () => {
    window.innerWidth = 800;
    const section = document.createElement('div');
    section.setAttribute('data-region', 'hood-tech');
    const clip = document.createElement('div');
    clip.style.overflowX = 'scroll';
    const anchor = document.createElement('span');
    section.append(clip);
    clip.append(anchor);
    document.body.append(section);
    vi.spyOn(section, 'getBoundingClientRect').mockReturnValue(rect(0, 30));
    vi.spyOn(clip, 'getBoundingClientRect').mockReturnValue(rect(80, 200));
    Object.defineProperty(clip, 'clientWidth', { configurable: true, value: 100 });

    expect(tooltipClampBounds(anchor)).toEqual({ left: 80, right: 80 });
  });
});

describe('applyTooltipShift', () => {
  afterEach(() => {
    document.body.replaceChildren();
    vi.restoreAllMocks();
    Reflect.deleteProperty(document.documentElement, 'clientWidth');
  });

  function mount(sectionRight: number, anchorLeft: number, naturalWidth: number) {
    window.innerWidth = 800;
    const section = document.createElement('div');
    section.setAttribute('data-region', 'hood-tech');
    const anchor = document.createElement('span');
    const tip = document.createElement('span');
    tip.textContent = 'DynamoDB';
    anchor.append(tip);
    section.append(anchor);
    document.body.append(section);
    vi.spyOn(section, 'getBoundingClientRect').mockReturnValue(rect(0, sectionRight));
    vi.spyOn(anchor, 'getBoundingClientRect').mockReturnValue(rect(anchorLeft, anchorLeft + 40));
    vi.spyOn(tip, 'offsetWidth', 'get').mockImplementation(() => {
      const max = tip.style.maxWidth;
      if (max.endsWith('px')) {
        return Math.min(naturalWidth, Number.parseFloat(max));
      }
      return naturalWidth;
    });
    return tip;
  }

  it('does nothing when the popup already fits', () => {
    const tip = mount(400, 16, 120);
    applyTooltipShift(tip.parentElement as HTMLElement, tip);
    expect(tip.style.transform).toBe('');
    expect(tip.style.maxWidth).toBe('');
  });

  it('shifts a right-edge popup and shrinks one that is wider than the section', () => {
    const shifted = mount(400, 200, 256);
    applyTooltipShift(shifted.parentElement as HTMLElement, shifted);
    expect(shifted.style.transform).toBe('translateX(-64px)');
    expect(shifted.style.maxWidth).toBe('');

    const shrunk = mount(100, 40, 256);
    applyTooltipShift(shrunk.parentElement as HTMLElement, shrunk);
    expect(shrunk.style.maxWidth).toBe('84px');
    expect(shrunk.style.transform).toBe('translateX(-32px)');
  });
});
