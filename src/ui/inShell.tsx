import type { ReactElement } from 'react';
import { createPortal } from 'react-dom';

export const SHELL_ID = 'app-shell';

/**
 * Renders a sheet's dimmed backdrop inside the app shell. Android WebView paints translucent
 * position:fixed layers over black instead of the page, so backdrops are absolute within the shell.
 */
export function inShell(node: ReactElement) {
  const shell = document.getElementById(SHELL_ID);
  return shell ? createPortal(node, shell) : node;
}
