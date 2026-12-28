/** download.ts — descàrrega d'un fitxer de text generat al navegador. */

export function downloadText(filename: string, text: string, mime: string): void {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

/** Nom de fitxer amb data ISO curta (YYYY-MM-DD). */
export function datedFilename(prefix: string, extension: string, date: Date = new Date()): string {
  const iso = date.toISOString().slice(0, 10);
  return `${prefix}_${iso}.${extension}`;
}
