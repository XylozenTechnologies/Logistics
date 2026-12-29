export type SharePdfResult = 'shared' | 'downloaded' | 'cancelled';

/**
 * Renders a printable DOM element (e.g. an A4 `.doc-sheet`) to a PDF file.
 * On mobile/browsers supporting Web Share API with files, opens the native
 * share sheet so the user can send the actual PDF via WhatsApp.
 * Otherwise downloads the PDF directly.
 */
export async function shareElementAsPdf(
  element: HTMLElement,
  filename: string,
  title: string,
  text?: string,
): Promise<SharePdfResult> {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import('html2canvas'),
    import('jspdf'),
  ]);

  const prevShadow = element.style.boxShadow;
  const innerSheet = element.querySelector<HTMLElement>('.doc-sheet');
  const prevInnerShadow = innerSheet?.style.boxShadow ?? '';
  element.style.boxShadow = 'none';
  if (innerSheet) innerSheet.style.boxShadow = 'none';
  let canvas: HTMLCanvasElement;
  try {
    canvas = await html2canvas(element, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#ffffff',
      logging: false,
      windowWidth: element.scrollWidth,
    });
  } finally {
    element.style.boxShadow = prevShadow;
    if (innerSheet) innerSheet.style.boxShadow = prevInnerShadow;
  }

  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();

  const imgWidth = pageWidth;
  const imgHeight = (canvas.height * imgWidth) / canvas.width;
  const imgData = canvas.toDataURL('image/png');

  let heightLeft = imgHeight;
  let position = 0;

  pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
  heightLeft -= pageHeight;

  // Add extra pages only if content meaningfully overflows a single A4 page (> 2mm).
  while (heightLeft > 2) {
    position = heightLeft - imgHeight;
    pdf.addPage();
    pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
    heightLeft -= pageHeight;
  }

  const blob = pdf.output('blob');
  const file = new File([blob], filename, { type: 'application/pdf' });

  const nav = navigator as Navigator & {
    canShare?: (data?: ShareData) => boolean;
    share?: (data?: ShareData) => Promise<void>;
  };

  if (typeof nav.share === 'function' && (!nav.canShare || nav.canShare({ files: [file] }))) {
    try {
      await nav.share({ files: [file], title, text });
      return 'shared';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return 'cancelled';
      // Fall back to direct download if native file share is rejected.
    }
  }

  const url = URL.createObjectURL(blob);
  Object.assign(document.createElement('a'), { href: url, download: filename }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'downloaded';
}
