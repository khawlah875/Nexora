import { exportProjectZip } from './exportService';
import type { ExportProgressState } from '../types/platform';

export async function downloadProjectAsZip(
  projectTitle: string,
  files: Array<{ path: string; content: string }>,
  onProgress?: (state: ExportProgressState) => void
): Promise<void> {
  await exportProjectZip(projectTitle, files, onProgress);
}

export function downloadSingleFile(filename: string, content: string, mime = 'text/plain'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
