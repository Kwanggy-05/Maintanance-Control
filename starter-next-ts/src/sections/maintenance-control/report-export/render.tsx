'use client';

import type { ReactElement } from 'react';

import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';

// ----------------------------------------------------------------------

function nextFrame() {
  return new Promise<void>((resolve) => {
    requestAnimationFrame(() => resolve());
  });
}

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
  await nextFrame();
  await nextFrame();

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

  const [{ domToPng }, { jsPDF }] = await Promise.all([
    import('modern-screenshot'),
    import('jspdf'),
  ]);

  const pdf = new jsPDF({ unit: 'pt', format: 'letter', orientation: 'portrait' });
  for (let i = 0; i < pages.length; i += 1) {
    const dataUrl = await domToPng(pages[i], {
      width: 1275,
      height: 1650,
      scale: 1,
      backgroundColor: '#ffffff',
    });
    if (i > 0) pdf.addPage();
    pdf.addImage(dataUrl, 'PNG', 0, 0, 612, 792, undefined, 'FAST');
  }
  pdf.save(fileName);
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
