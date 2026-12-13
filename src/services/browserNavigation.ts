export function reloadCurrentDocument(): void {
  window.location.reload();
}

/**
 * Skickar webbläsaren till en extern adress. Ligger här av samma skäl som
 * omladdningen ovan: window.location går inte att stubba i test utan att
 * läcka mellan testfall.
 */
export function navigateToExternalUrl(url: string): void {
  window.location.assign(url);
}
