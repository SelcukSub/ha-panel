/** A very short vibration so a tap is felt, not only seen. Silently does nothing where unsupported. */
export function haptic() {
  try {
    navigator.vibrate?.(10);
  } catch {
    // Some WebViews throw instead of returning false.
  }
}

/** Vibrates on the first touch of any enabled button or link, so every control feels the same. Returns an uninstaller. */
export function installPressFeedback(doc: Document): () => void {
  const onDown = (e: Event) => {
    const el = (e.target as Element | null)?.closest?.('button, a[href], [role="switch"]');
    if (el && !(el as HTMLButtonElement).disabled) haptic();
  };
  doc.addEventListener('pointerdown', onDown, { passive: true });
  return () => doc.removeEventListener('pointerdown', onDown);
}
