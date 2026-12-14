/**
 * Install lightweight radial ripple feedback on every interactive click or tap.
 */
export function installTapFeedback(): () => void {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return () => {};
  }

  const INTERACTIVE_SELECTOR = [
    'button',
    'a',
    '[role="tab"]',
    '[role="menuitem"]',
    '[role="button"]',
    '.home-note-card',
    '.home-chip-pill',
    '.create-tpl-card',
    '.wallpaper-card',
    '.accent-swatch-btn',
    '.sound-option-row',
    '.chat-room-item',
    'label.block-upload-btn',
    'input[type="checkbox"]',
  ].join(', ');

  const onPointerDown = (e: PointerEvent) => {
    if (e.button > 0) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rawTarget = e.target as HTMLElement | null;
    if (!rawTarget) return;
    const target = rawTarget.closest(INTERACTIVE_SELECTOR) as HTMLElement | null;
    if (!target) return;
    if (target.hasAttribute('disabled') || target.getAttribute('aria-disabled') === 'true') {
      return;
    }

    const ring = document.createElement('span');
    ring.className = 'tap-ripple-ring';
    ring.setAttribute('aria-hidden', 'true');
    ring.style.left = `${Math.round(e.clientX)}px`;
    ring.style.top = `${Math.round(e.clientY)}px`;
    document.body.appendChild(ring);

    const cleanup = () => {
      if (ring.parentNode) ring.parentNode.removeChild(ring);
    };
    ring.addEventListener('animationend', cleanup, { once: true });
    window.setTimeout(cleanup, 420);
  };

  document.addEventListener('pointerdown', onPointerDown, { passive: true });
  return () => {
    document.removeEventListener('pointerdown', onPointerDown);
  };
}
