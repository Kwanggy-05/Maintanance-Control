'use client';

import type { ReactElement } from 'react';

import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';

// ----------------------------------------------------------------------

function triggerDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/**
 * Draws a document out of sight. It never waits for an animation frame: browsers stop those in
 * a tab that is not in view, and an export has to finish when the user looks at another tab.
 */
export async function mountHidden(element: ReactElement, width: number) {
  const container = document.createElement('div');
  Object.assign(container.style, {
    position: 'fixed',
    left: '-10000px',
    top: '0',
    width: `${width}px`,
    background: '#ffffff',
    pointerEvents: 'none',
    zIndex: '-1',
  });
  document.body.appendChild(container);

  const root = createRoot(container);
  flushSync(() => {
    root.render(element);
  });

  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const images = Array.from(container.querySelectorAll('img'));
  await Promise.all(
    images.map((img) =>
      img.complete
        ? Promise.resolve()
        : new Promise<void>((resolve) => {
            img.onload = () => resolve();
            img.onerror = () => resolve();
          })
    )
  );
  await Promise.all(images.map((img) => img.decode?.().catch(() => {}) ?? Promise.resolve()));

  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    root.unmount();
    container.remove();
  };

  return { root: container, cleanup };
}

export async function downloadNodeAsPng(
  node: HTMLElement,
  options: { width: number; height: number; fileName: string }
) {
  const { domToPng } = await import('modern-screenshot');
  const dataUrl = await domToPng(node, {
    width: options.width,
    height: options.height,
    scale: 1,
    backgroundColor: '#ffffff',
  });
  const blob = await (await fetch(dataUrl)).blob();
  triggerDownload(blob, options.fileName);
}

export async function downloadPdfFromRoot(root: HTMLElement, fileName: string) {
  const pages = Array.from(root.querySelectorAll<HTMLElement>('[data-pdf-page]'));
  if (!pages.length) throw new Error('ไม่พบหน้าเอกสาร PDF');

  const [{ domToJpeg }, { jsPDF }] = await Promise.all([
    import('modern-screenshot'),
    import('jspdf'),
  ]);

  const pdf = new jsPDF({ unit: 'pt', format: 'letter', orientation: 'portrait' });
  for (let i = 0; i < pages.length; i += 1) {
    // JPEG: pages carry photos, which would make a PNG many times larger.
    const dataUrl = await domToJpeg(pages[i], {
      width: 1275,
      height: 1650,
      scale: 1.5,
      quality: 0.88,
      backgroundColor: '#ffffff',
    });
    if (i > 0) pdf.addPage();
    pdf.addImage(dataUrl, 'JPEG', 0, 0, 612, 792);
  }
  triggerDownload(pdf.output('blob'), fileName);
}

/** The longest side of a photo in a document, in pixels. */
const THUMBNAIL_SIZE = 480;

async function thumbnail(url: string) {
  const res = await fetch(url, { credentials: 'same-origin' });
  if (!res.ok) throw new Error(`โหลดรูปไม่สำเร็จ (${res.status})`);
  const bitmap = await createImageBitmap(await res.blob());
  const scale = Math.min(1, THUMBNAIL_SIZE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', 0.85);
}

/**
 * Small copies of photos, by their address. Phone photos at full size would fill the memory
 * of the browser. One that cannot be read is left out, so it does not stop the whole document.
 */
export async function loadThumbnails(urls: string[]): Promise<Map<string, string>> {
  const thumbnails = new Map<string, string>();
  const queue = [...new Set(urls)];
  const worker = async () => {
    for (let url = queue.shift(); url; url = queue.shift()) {
      try {
        thumbnails.set(url, await thumbnail(url));
      } catch {
        // Shown in the document as a photo that could not be opened.
      }
    }
  };
  await Promise.all(Array.from({ length: 4 }, worker));
  return thumbnails;
}

export function downloadTextFile(text: string, fileName: string) {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  triggerDownload(blob, fileName);
}

export async function downloadXlsx(rows: (string | number)[][], fileName: string) {
  const XLSX = await import('xlsx');
  const worksheet = XLSX.utils.aoa_to_sheet(rows);
  worksheet['!cols'] = [
    { wch: 5 },
    { wch: 16 },
    { wch: 12 },
    { wch: 50 },
    { wch: 24 },
    { wch: 20 },
    { wch: 26 },
    { wch: 16 },
    { wch: 20 },
    { wch: 18 },
    { wch: 18 },
    { wch: 12 },
    { wch: 12 },
    { wch: 12 },
  ];
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'รายการงาน');
  XLSX.writeFile(workbook, fileName);
}
