import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import { Employee, CardDimensions, ExportOptions, CARD_DIMENSIONS } from '@/types';

async function waitForImages(element: HTMLElement): Promise<void> {
  const images = Array.from(element.querySelectorAll('img'));
  await Promise.all(
    images.map((img) => {
      if (img.complete && img.naturalWidth > 0) return Promise.resolve();
      return new Promise<void>((resolve) => {
        const done = () => resolve();
        img.addEventListener('load', done, { once: true });
        img.addEventListener('error', done, { once: true });
        setTimeout(done, 4000);
      });
    })
  );
}

async function renderCardToCanvas(
  element: HTMLElement,
  dimensions: CardDimensions
): Promise<HTMLCanvasElement> {
  await waitForImages(element);
  const pixelRatio = 3;
  const dataUrl = await toPng(element, {
    width: dimensions.widthPx,
    height: dimensions.heightPx,
    pixelRatio,
    backgroundColor: '#FFFFFF',
    skipFonts: false,
    style: {
      transform: 'none',
      width: `${dimensions.widthPx}px`,
      height: `${dimensions.heightPx}px`,
    },
  } as any);

  // Create canvas from data URL
  return new Promise<HTMLCanvasElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = dimensions.widthPx * pixelRatio;
      canvas.height = dimensions.heightPx * pixelRatio;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Failed to get canvas context'));
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas);
    };
    img.onerror = () => reject(new Error('Failed to load image from data URL'));
    img.src = dataUrl;
  });
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function downloadDataUrl(dataUrl: string, filename: string): void {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export async function exportSingleCardPNG(
  frontEl: HTMLElement,
  backEl: HTMLElement,
  employeeName: string,
  dimensions: CardDimensions = CARD_DIMENSIONS
): Promise<void> {
  const [frontCanvas, backCanvas] = await Promise.all([
    renderCardToCanvas(frontEl, dimensions),
    renderCardToCanvas(backEl, dimensions),
  ]);

  const frontUrl = frontCanvas.toDataURL('image/png', 1.0);
  const backUrl = backCanvas.toDataURL('image/png', 1.0);

  // Download both with 400ms delay so browser does not block the second file
  const baseName = slugify(employeeName) || 'id-card';
  downloadDataUrl(frontUrl, `${baseName}-depan.png`);
  await new Promise((resolve) => setTimeout(resolve, 400));
  downloadDataUrl(backUrl, `${baseName}-belakang.png`);
}

export async function exportSingleCardPDF(
  frontEl: HTMLElement,
  backEl: HTMLElement,
  employeeName: string,
  dimensions: CardDimensions = CARD_DIMENSIONS
): Promise<void> {
  const [frontCanvas, backCanvas] = await Promise.all([
    renderCardToCanvas(frontEl, dimensions),
    renderCardToCanvas(backEl, dimensions),
  ]);

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [dimensions.widthMm, dimensions.heightMm],
    compress: true,
  });

  const frontDataUrl = frontCanvas.toDataURL('image/png', 1.0);
  const backDataUrl = backCanvas.toDataURL('image/png', 1.0);

  pdf.addImage(frontDataUrl, 'PNG', 0, 0, dimensions.widthMm, dimensions.heightMm);
  pdf.addPage([dimensions.widthMm, dimensions.heightMm], 'portrait');
  pdf.addImage(backDataUrl, 'PNG', 0, 0, dimensions.widthMm, dimensions.heightMm);

  pdf.save(`${slugify(employeeName) || 'id-card'}-CR80.pdf`);
}

interface A4LayoutConfig {
  cols: number;
  rows: number;
  marginLeft: number;
  marginTop: number;
  gapX: number;
  gapY: number;
}

function getA4Layout(layout: ExportOptions['layout']): A4LayoutConfig {
  const cardW = CARD_DIMENSIONS.widthMm;
  const cardH = CARD_DIMENSIONS.heightMm;
  const pageW = 297; // A4 landscape width
  const pageH = 210; // A4 landscape height

  if (layout === 'a4-grid-10') {
    return {
      cols: 5,
      rows: 2,
      marginLeft: (pageW - 5 * cardW) / 2 / 4, // distributed
      marginTop: (pageH - 2 * cardH) / 2 / 1,
      gapX: (pageW - 5 * cardW) / 4,
      gapY: (pageH - 2 * cardH) / 1,
    };
  }
  // a4-grid-8 (4x2)
  return {
    cols: 4,
    rows: 2,
    marginLeft: (pageW - 4 * cardW) / 2 / 3,
    marginTop: (pageH - 2 * cardH) / 2 / 1,
    gapX: (pageW - 4 * cardW) / 3,
    gapY: (pageH - 2 * cardH) / 1,
  };
}

function drawCropMarks(pdf: jsPDF, x: number, y: number, w: number, h: number): void {
  const len = 3;
  const offset = 1;
  pdf.setDrawColor(148, 163, 184);
  pdf.setLineWidth(0.15);
  // Top-left
  pdf.line(x - offset - len, y, x - offset, y);
  pdf.line(x, y - offset - len, x, y - offset);
  // Top-right
  pdf.line(x + w + offset, y, x + w + offset + len, y);
  pdf.line(x + w, y - offset - len, x + w, y - offset);
  // Bottom-left
  pdf.line(x - offset - len, y + h, x - offset, y + h);
  pdf.line(x, y + h + offset, x, y + h + offset + len);
  // Bottom-right
  pdf.line(x + w + offset, y + h, x + w + offset + len, y + h);
  pdf.line(x + w, y + h + offset, x + w, y + h + offset + len);
}

export async function exportA4GridPDF(
  employees: Employee[],
  getFrontEl: (id: string) => HTMLElement | null,
  getBackEl: (id: string) => HTMLElement | null,
  options: ExportOptions
): Promise<void> {
  const layout = getA4Layout(options.layout);
  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const cardW = CARD_DIMENSIONS.widthMm;
  const cardH = CARD_DIMENSIONS.heightMm;

  // Render all canvases first
  const frontCanvases: HTMLCanvasElement[] = [];
  const backCanvases: HTMLCanvasElement[] = [];

  for (const emp of employees) {
    const frontEl = getFrontEl(emp.id);
    const backEl = getBackEl(emp.id);
    if (!frontEl || !backEl) continue;

    const [fc, bc] = await Promise.all([
      renderCardToCanvas(frontEl, CARD_DIMENSIONS),
      renderCardToCanvas(backEl, CARD_DIMENSIONS),
    ]);
    frontCanvases.push(fc);
    backCanvases.push(bc);
  }

  // Draw front page(s)
  for (let page = 0; page < frontCanvases.length; page += layout.cols * layout.rows) {
    if (page > 0) pdf.addPage('a4', 'landscape');
    const chunk = frontCanvases.slice(page, page + layout.cols * layout.rows);
    chunk.forEach((canvas, idx) => {
      const col = idx % layout.cols;
      const row = Math.floor(idx / layout.cols);
      const x = layout.marginLeft + col * (cardW + layout.gapX);
      const y = layout.marginTop + row * (cardH + layout.gapY);

      const dataUrl = canvas.toDataURL('image/png', 1.0);
      pdf.addImage(dataUrl, 'PNG', x, y, cardW, cardH);
      if (options.includeCropMarks) drawCropMarks(pdf, x, y, cardW, cardH);
    });
  }

  // Draw back page(s) with mirrored columns for duplex printing
  for (let page = 0; page < backCanvases.length; page += layout.cols * layout.rows) {
    pdf.addPage('a4', 'landscape');
    const chunk = backCanvases.slice(page, page + layout.cols * layout.rows);
    chunk.forEach((canvas, idx) => {
      const col = idx % layout.cols;
      const mirroredCol = layout.cols - 1 - col;
      const row = Math.floor(idx / layout.cols);
      const x = layout.marginLeft + mirroredCol * (cardW + layout.gapX);
      const y = layout.marginTop + row * (cardH + layout.gapY);

      const dataUrl = canvas.toDataURL('image/png', 1.0);
      pdf.addImage(dataUrl, 'PNG', x, y, cardW, cardH);
      if (options.includeCropMarks) drawCropMarks(pdf, x, y, cardW, cardH);
    });
  }

  pdf.save(`bilafiah_id_cards_${options.layout}_${Date.now()}.pdf`);
}
