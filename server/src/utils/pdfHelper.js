const fs = require('fs');
const path = require('path');
const { PDFDocument, StandardFonts, rgb, degrees } = require('pdf-lib');
const config = require('../config');

function ensureStorageDirs() {
  [config.dataDir, config.uploadsDir, config.materialsDir, config.previewsDir, config.screenshotsDir].forEach((dir) => {
    fs.mkdirSync(dir, { recursive: true });
  });
}

function toAsciiSafe(text) {
  return String(text || '')
    .replace(/₹/g, 'Rs.')
    .replace(/[^\x20-\x7E\n]/g, ' ')
    .trim();
}

async function generateSamplePdf({
  title,
  categoryLabel,
  branch,
  semester,
  subjectCode,
  subjectName,
  examYear,
  isPaid,
  priceInr,
  pages = 3,
}) {
  const pdfDoc = await PDFDocument.create();
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

  for (let i = 1; i <= pages; i += 1) {
    const page = pdfDoc.addPage([595, 842]);
    const { width, height } = page.getSize();

    page.drawRectangle({
      x: 32,
      y: height - 110,
      width: width - 64,
      height: 78,
      color: rgb(0.11, 0.23, 0.45),
    });

    page.drawText('DIPLOMA WITH AVII - BTEUP STUDY MATERIAL', {
      x: 48,
      y: height - 58,
      size: 13,
      font: fontBold,
      color: rgb(1, 1, 1),
    });

    page.drawText(toAsciiSafe(`${branch} | Semester ${semester} | ${categoryLabel}`), {
      x: 48,
      y: height - 80,
      size: 10,
      font: fontRegular,
      color: rgb(0.85, 0.9, 1),
    });

    page.drawText(toAsciiSafe(title), {
      x: 40,
      y: height - 150,
      size: 16,
      font: fontBold,
      color: rgb(0.08, 0.12, 0.2),
    });

    const meta = `Subject: ${subjectName} (${subjectCode || 'BTEUP'}) | Year: ${examYear || 'Latest'} | Page ${i} of ${pages}`;
    page.drawText(toAsciiSafe(meta), {
      x: 40,
      y: height - 174,
      size: 10,
      font: fontRegular,
      color: rgb(0.35, 0.4, 0.48),
    });

    const lines = [
      `Page ${i} Content Preview:`,
      '',
      'Section A - Short Answer Questions (Attempt all 5 parts, 2 marks each)',
      '1. Define the core principles and state practical engineering applications in industry.',
      '2. Explain key differences with neat block diagram and standard BTEUP notation.',
      '3. Write short notes on efficiency, safety factors, and standard testing methods.',
      '',
      'Section B - Medium Answer Questions (Attempt any 2 parts, 5 marks each)',
      '4. Derive the governing equation clearly stating all assumptions used.',
      '5. Solve numerical problem based on previous BTEUP board examination pattern.',
      '',
      'Section C - Long Answer / Detailed Notes (10 marks)',
      '6. Explain working construction, advantages, limitations, and real-world case study.',
      '',
      isPaid
        ? `Premium Resource (Rs.${priceInr}) - Upload your real BTEUP PDF from the Admin Dashboard to replace this sample.`
        : 'Free Resource - Upload your real BTEUP PDF from the Admin Dashboard to replace this sample.',
    ];

    let cursorY = height - 215;
    for (const line of lines) {
      page.drawText(toAsciiSafe(line), {
        x: 40,
        y: cursorY,
        size: line.startsWith('Section') || line.startsWith('Page ') ? 11 : 10,
        font: line.startsWith('Section') || line.startsWith('Page ') ? fontBold : fontRegular,
        color: rgb(0.15, 0.18, 0.24),
      });
      cursorY -= 22;
    }

    page.drawText('Diploma with Avii | BTEUP Student Portal | Replace sample via Admin Panel', {
      x: 40,
      y: 32,
      size: 8.5,
      font: fontRegular,
      color: rgb(0.45, 0.5, 0.58),
    });
  }

  return pdfDoc.save();
}

async function createPreviewPdf(sourcePath, outputPath, title = 'Study Material') {
  try {
    const bytes = fs.readFileSync(sourcePath);
    const srcDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
    const totalPages = srcDoc.getPageCount();
    const previewCount = totalPages > 3 ? 2 : 1;

    const previewDoc = await PDFDocument.create();
    const fontBold = await previewDoc.embedFont(StandardFonts.HelveticaBold);
    const indices = Array.from({ length: Math.min(previewCount, totalPages) }, (_, idx) => idx);
    const copiedPages = await previewDoc.copyPages(srcDoc, indices);

    for (const page of copiedPages) {
      const { width, height } = page.getSize();
      page.drawText('FREE SAMPLE PREVIEW - DIPLOMA WITH AVII', {
        x: width * 0.14,
        y: height * 0.45,
        size: 22,
        font: fontBold,
        color: rgb(0.85, 0.18, 0.18),
        opacity: 0.22,
        rotate: degrees(32),
      });
      page.drawRectangle({
        x: 0,
        y: 0,
        width,
        height: 28,
        color: rgb(0.1, 0.16, 0.3),
      });
      page.drawText(`PREVIEW ONLY (${indices.length} of ${totalPages} pages) - Unlock full PDF on Diploma with Avii`, {
        x: 20,
        y: 10,
        size: 9,
        font: fontBold,
        color: rgb(1, 1, 1),
      });
      previewDoc.addPage(page);
    }

    const outBytes = await previewDoc.save();
    fs.writeFileSync(outputPath, outBytes);
    return { totalPages, previewPages: indices.length };
  } catch (err) {
    const fallbackBytes = await generateSamplePdf({
      title: `${title} (Preview Notice)`,
      categoryLabel: 'Preview',
      branch: 'BTEUP',
      semester: '-',
      subjectCode: '',
      subjectName: title,
      examYear: '',
      isPaid: true,
      priceInr: 0,
      pages: 1,
    });
    fs.writeFileSync(outputPath, fallbackBytes);
    return { totalPages: 1, previewPages: 1 };
  }
}

async function getWatermarkedPdfBuffer(sourcePath, buyerIdentity) {
  const rawBytes = fs.readFileSync(sourcePath);
  try {
    const pdfDoc = await PDFDocument.load(rawBytes, { ignoreEncryption: true });
    const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const pages = pdfDoc.getPages();
    const label = toAsciiSafe(`Licensed to: ${buyerIdentity} | Diploma with Avii (Do not share)`);

    for (const page of pages) {
      page.drawText(label, {
        x: 24,
        y: 14,
        size: 8,
        font: fontRegular,
        color: rgb(0.45, 0.15, 0.15),
        opacity: 0.7,
      });
    }

    return Buffer.from(await pdfDoc.save());
  } catch (err) {
    return rawBytes;
  }
}

function safeUnlink(filePath) {
  if (!filePath) return;
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch (err) {
    console.warn('Could not delete file:', filePath, err.message);
  }
}

module.exports = {
  ensureStorageDirs,
  generateSamplePdf,
  createPreviewPdf,
  getWatermarkedPdfBuffer,
  safeUnlink,
  path,
};
