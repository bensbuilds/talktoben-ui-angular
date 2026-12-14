// Keep Technology Overview popups inside the section and the window.

/** Horizontal edges, in viewport pixels, that a tech-label popup must stay within. */
export type TooltipBounds = {
  left: number;
  right: number;
};

/** Space left beside a popup that had to move so its shadow stays inside the section. */
const TIP_PADDING = 8;

const CLIP_OVERFLOW = new Set(['auto', 'scroll', 'hidden', 'clip']);

/**
 * Shift a left-aligned popup so it stays inside `bounds`.
 *
 * `anchorLeft` is the popup's left edge before any shift (the label's left).
 * `width` is the popup's laid-out width. A negative `shift` moves it left.
 * `maxWidth` is set when the popup is wider than the area that contains it.
 * A popup that already fits is left where it is.
 */
export function shiftTooltipIntoBounds(
  anchorLeft: number,
  width: number,
  bounds: TooltipBounds,
): { shift: number; maxWidth: number | null } {
  const rawRoom = Math.max(0, bounds.right - bounds.left);
  const pad = rawRoom > TIP_PADDING * 2 ? TIP_PADDING : 0;
  const minLeft = bounds.left + pad;
  const maxRight = bounds.right - pad;
  const available = Math.max(0, maxRight - minLeft);
  const maxWidth = width > rawRoom ? (pad === 0 ? rawRoom : available) : null;
  const used = maxWidth ?? width;

  if (width <= rawRoom && anchorLeft >= bounds.left && anchorLeft + width <= bounds.right) {
    return { shift: 0, maxWidth: null };
  }

  let left = anchorLeft;
  if (left + used > maxRight) {
    left = maxRight - used;
  }
  if (left < minLeft) {
    left = minLeft;
  }
  return { shift: Math.round(left - anchorLeft), maxWidth };
}

/**
 * Tightest horizontal box the popup can use: the Technology Overview section,
 * any ancestor that clips overflow, and the viewport.
 */
export function tooltipClampBounds(anchor: HTMLElement): TooltipBounds {
  const clientWidth = document.documentElement.clientWidth;
  const viewportWidth = clientWidth > 0 ? clientWidth : window.innerWidth;
  let left = 0;
  let right = viewportWidth;

  const section = anchor.closest("[data-region='hood-tech']");
  if (section instanceof HTMLElement) {
    const rect = section.getBoundingClientRect();
    if (rect.width > 0) {
      left = Math.max(left, rect.left);
      right = Math.min(right, rect.right);
    }
  }

  let node = anchor.parentElement;
  while (node) {
    if (CLIP_OVERFLOW.has(getComputedStyle(node).overflowX)) {
      const rect = node.getBoundingClientRect();
      const boxRight = rect.left + node.clientWidth;
      if (boxRight > rect.left) {
        left = Math.max(left, rect.left);
        right = Math.min(right, boxRight);
      }
    }
    node = node.parentElement;
  }

  if (right < left) {
    right = left;
  }
  return { left, right };
}

/**
 * Pull `tip` back into view. The tip stays left-aligned to `anchor` until that
 * would cross the section or the viewport.
 */
export function applyTooltipShift(anchor: HTMLElement, tip: HTMLElement): void {
  tip.style.transform = '';
  tip.style.maxWidth = '';
  const bounds = tooltipClampBounds(anchor);
  const anchorLeft = anchor.getBoundingClientRect().left;
  const first = shiftTooltipIntoBounds(anchorLeft, tip.offsetWidth, bounds);
  if (first.maxWidth != null) {
    tip.style.maxWidth = `${first.maxWidth}px`;
  }
  const placed = shiftTooltipIntoBounds(anchorLeft, tip.offsetWidth, bounds);
  tip.style.transform = placed.shift === 0 ? '' : `translateX(${placed.shift}px)`;
}
