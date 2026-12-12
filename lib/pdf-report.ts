import {
  clip,
  endPath,
  PDFDocument,
  type PDFFont,
  type PDFImage,
  type PDFPage,
  popGraphicsState,
  pushGraphicsState,
  rectangle,
  rgb,
  StandardFonts,
} from "pdf-lib";
import { formatSemesterLabel, type SemesterNumber } from "./academic-records";
import { formatGPA } from "./calculator";

export interface PdfCourseItem {
  codeOrTitle: string;
  creditUnit: number;
  grade: string;
  gradePoint: number;
  qualityPoint: number;
}

export interface PdfReportInput {
  student: {
    fullName: string;
    department: string;
    faculty: string;
    photo?: {
      buffer: Uint8Array;
      contentType: string;
    } | null;
  };
  record: {
    yearLevel: number;
    semester: number;
    totalCreditUnits: number;
    totalQualityPoints: number;
    gpa: number;
    cgpa: number;
    updatedAt: Date;
    courses: PdfCourseItem[];
  };
  previousTotals: {
    count: number;
    totalCreditUnits: number;
    totalQualityPoints: number;
  };
  generatedAt?: Date;
}

const PAGE_WIDTH = 595.28; // A4 width in pt
const PAGE_HEIGHT = 841.89; // A4 height in pt
const MARGIN_X = 44;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2;
const FOOTER_Y = 36;

const COLORS = {
  indigo: rgb(0.31, 0.275, 0.898), // #4F46E5
  indigoDark: rgb(0.192, 0.18, 0.506),
  indigoLight: rgb(0.933, 0.949, 1),
  emeraldDark: rgb(0.024, 0.373, 0.275),
  emeraldLight: rgb(0.925, 0.992, 0.961),
  emeraldBorder: rgb(0.655, 0.953, 0.816),
  slate900: rgb(0.059, 0.09, 0.165),
  slate700: rgb(0.2, 0.255, 0.333),
  slate500: rgb(0.392, 0.455, 0.545),
  slate200: rgb(0.886, 0.91, 0.941),
  slate100: rgb(0.945, 0.961, 0.976),
  white: rgb(1, 1, 1),
};

function sanitizePdfText(value: string): string {
  // Replace non-WinAnsi characters safely so StandardFonts never throws during encoding.
  return value.replace(/[^\x20-\x7E\xA0-\xFF]/g, "?");
}

function formatPdfDate(date: Date): string {
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  });
}

function truncateTextToWidth(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number,
): string {
  const safe = sanitizePdfText(text);
  if (font.widthOfTextAtSize(safe, fontSize) <= maxWidth) {
    return safe;
  }

  const ellipsis = "...";
  let trimmed = safe;
  while (
    trimmed.length > 0 &&
    font.widthOfTextAtSize(trimmed + ellipsis, fontSize) > maxWidth
  ) {
    trimmed = trimmed.slice(0, -1);
  }
  return trimmed + ellipsis;
}

function drawRightAlignedText(
  page: PDFPage,
  text: string,
  rightX: number,
  y: number,
  font: PDFFont,
  size: number,
  color: ReturnType<typeof rgb>,
) {
  const safe = sanitizePdfText(text);
  const width = font.widthOfTextAtSize(safe, size);
  page.drawText(safe, { x: rightX - width, y, font, size, color });
}

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "ST";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function drawCenteredText(
  page: PDFPage,
  text: string,
  centerX: number,
  y: number,
  font: PDFFont,
  size: number,
  color: ReturnType<typeof rgb>,
) {
  const safe = sanitizePdfText(text);
  const width = font.widthOfTextAtSize(safe, size);
  page.drawText(safe, { x: centerX - width / 2, y, font, size, color });
}

/**
 * Generates an A4 PDF academic report containing header info, course breakdown table,
 * totals row, semester GPA, previous & cumulative totals, highlighted CGPA, and footer.
 */
export async function generateSemesterPdf(
  input: PdfReportInput,
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const generatedDate = input.generatedAt ?? new Date();
  const generatedLabel = formatPdfDate(generatedDate);
  const updatedLabel = formatPdfDate(input.record.updatedAt);
  const semesterLabel = formatSemesterLabel(
    input.record.semester as SemesterNumber,
  );
  const termTitle = `Year ${input.record.yearLevel} - ${semesterLabel}`;

  const pages: PDFPage[] = [];
  let page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  pages.push(page);
  let y = PAGE_HEIGHT - 44;

  // 1. Header Banner with Square Profile Picture
  const headerHeight = 96;
  const photoSize = 68;
  const photoX = MARGIN_X + 14;
  const photoY = y - headerHeight + (headerHeight - photoSize) / 2;
  const headerTextX = photoX + photoSize + 14;

  page.drawRectangle({
    x: MARGIN_X,
    y: y - headerHeight,
    width: CONTENT_WIDTH,
    height: headerHeight,
    color: COLORS.indigoLight,
    borderColor: COLORS.indigo,
    borderWidth: 1,
  });

  let embeddedPhoto: PDFImage | null = null;
  if (input.student.photo) {
    try {
      if (input.student.photo.contentType === "image/png") {
        embeddedPhoto = await pdfDoc.embedPng(input.student.photo.buffer);
      } else if (input.student.photo.contentType === "image/jpeg") {
        embeddedPhoto = await pdfDoc.embedJpg(input.student.photo.buffer);
      }
    } catch {
      embeddedPhoto = null;
    }
  }

  page.drawRectangle({
    x: photoX,
    y: photoY,
    width: photoSize,
    height: photoSize,
    color: COLORS.white,
  });

  if (embeddedPhoto) {
    const scale = Math.max(
      photoSize / embeddedPhoto.width,
      photoSize / embeddedPhoto.height,
    );
    const drawWidth = embeddedPhoto.width * scale;
    const drawHeight = embeddedPhoto.height * scale;
    const drawX = photoX + (photoSize - drawWidth) / 2;
    const drawY = photoY + (photoSize - drawHeight) / 2;

    page.pushOperators(
      pushGraphicsState(),
      rectangle(photoX, photoY, photoSize, photoSize),
      clip(),
      endPath(),
    );
    page.drawImage(embeddedPhoto, {
      x: drawX,
      y: drawY,
      width: drawWidth,
      height: drawHeight,
    });
    page.pushOperators(popGraphicsState());
  } else {
    drawCenteredText(
      page,
      getInitials(input.student.fullName),
      photoX + photoSize / 2,
      photoY + photoSize / 2 - 7,
      fontBold,
      20,
      COLORS.indigoDark,
    );
  }

  page.drawRectangle({
    x: photoX,
    y: photoY,
    width: photoSize,
    height: photoSize,
    borderColor: COLORS.indigo,
    borderWidth: 1,
  });

  page.drawText("CGPA CALCULATOR - ACADEMIC SEMESTER REPORT", {
    x: headerTextX,
    y: y - 22,
    font: fontBold,
    size: 10,
    color: COLORS.indigoDark,
  });

  page.drawText(truncateTextToWidth(input.student.fullName, fontBold, 15, 290), {
    x: headerTextX,
    y: y - 45,
    font: fontBold,
    size: 15,
    color: COLORS.slate900,
  });

  page.drawText(
    truncateTextToWidth(
      `Department: ${input.student.department}   |   Faculty: ${input.student.faculty}`,
      fontRegular,
      9.5,
      365,
    ),
    {
      x: headerTextX,
      y: y - 64,
      font: fontRegular,
      size: 9.5,
      color: COLORS.slate700,
    },
  );

  page.drawText(sanitizePdfText(termTitle), {
    x: headerTextX,
    y: y - 82,
    font: fontBold,
    size: 10.5,
    color: COLORS.indigo,
  });

  drawRightAlignedText(
    page,
    `Generated: ${generatedLabel}`,
    MARGIN_X + CONTENT_WIDTH - 14,
    y - 22,
    fontRegular,
    8.5,
    COLORS.slate700,
  );

  y -= headerHeight + 24;

  // 2. Course Table Header
  const colCodeX = MARGIN_X + 10;
  const colCuRightX = MARGIN_X + 290;
  const colGradeCenterX = MARGIN_X + 338;
  const colGpRightX = MARGIN_X + 425;
  const colQpRightX = MARGIN_X + CONTENT_WIDTH - 10;
  const rowHeight = 24;

  function drawTableHeader(targetPage: PDFPage, topY: number): number {
    targetPage.drawRectangle({
      x: MARGIN_X,
      y: topY - rowHeight,
      width: CONTENT_WIDTH,
      height: rowHeight,
      color: COLORS.slate900,
    });

    const textY = topY - 16;
    targetPage.drawText("Course Code/Title", {
      x: colCodeX,
      y: textY,
      font: fontBold,
      size: 9.5,
      color: COLORS.white,
    });
    drawRightAlignedText(
      targetPage,
      "Credit Unit",
      colCuRightX,
      textY,
      fontBold,
      9.5,
      COLORS.white,
    );
    drawCenteredText(
      targetPage,
      "Grade",
      colGradeCenterX,
      textY,
      fontBold,
      9.5,
      COLORS.white,
    );
    drawRightAlignedText(
      targetPage,
      "Grade Point",
      colGpRightX,
      textY,
      fontBold,
      9.5,
      COLORS.white,
    );
    drawRightAlignedText(
      targetPage,
      "Quality Point",
      colQpRightX,
      textY,
      fontBold,
      9.5,
      COLORS.white,
    );

    return topY - rowHeight;
  }

  y = drawTableHeader(page, y);

  // Course Rows (with automatic page break if many courses)
  input.record.courses.forEach((course, index) => {
    if (y - rowHeight < FOOTER_Y + 145) {
      page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
      pages.push(page);
      y = PAGE_HEIGHT - 44;
      y = drawTableHeader(page, y);
    }

    const rowBg = index % 2 === 1 ? COLORS.slate100 : COLORS.white;
    page.drawRectangle({
      x: MARGIN_X,
      y: y - rowHeight,
      width: CONTENT_WIDTH,
      height: rowHeight,
      color: rowBg,
      borderColor: COLORS.slate200,
      borderWidth: 0.5,
    });

    const textY = y - 16;
    page.drawText(
      truncateTextToWidth(course.codeOrTitle, fontRegular, 9.5, 225),
      {
        x: colCodeX,
        y: textY,
        font: fontRegular,
        size: 9.5,
        color: COLORS.slate900,
      },
    );
    drawRightAlignedText(
      page,
      String(course.creditUnit),
      colCuRightX,
      textY,
      fontRegular,
      9.5,
      COLORS.slate700,
    );
    drawCenteredText(
      page,
      course.grade,
      colGradeCenterX,
      textY,
      fontBold,
      9.5,
      COLORS.slate900,
    );
    drawRightAlignedText(
      page,
      String(course.gradePoint),
      colGpRightX,
      textY,
      fontRegular,
      9.5,
      COLORS.slate700,
    );
    drawRightAlignedText(
      page,
      String(course.qualityPoint),
      colQpRightX,
      textY,
      fontBold,
      9.5,
      COLORS.slate900,
    );

    y -= rowHeight;
  });

  // 3. Total Row at bottom of table
  if (y - rowHeight < FOOTER_Y + 140) {
    page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    pages.push(page);
    y = PAGE_HEIGHT - 44;
  }

  page.drawRectangle({
    x: MARGIN_X,
    y: y - rowHeight,
    width: CONTENT_WIDTH,
    height: rowHeight,
    color: COLORS.indigoLight,
    borderColor: COLORS.indigo,
    borderWidth: 0.75,
  });

  const totalTextY = y - 16;
  page.drawText("Total", {
    x: colCodeX,
    y: totalTextY,
    font: fontBold,
    size: 10,
    color: COLORS.indigoDark,
  });
  drawRightAlignedText(
    page,
    String(input.record.totalCreditUnits),
    colCuRightX,
    totalTextY,
    fontBold,
    10,
    COLORS.indigoDark,
  );
  drawRightAlignedText(
    page,
    String(input.record.totalQualityPoints),
    colQpRightX,
    totalTextY,
    fontBold,
    10,
    COLORS.indigoDark,
  );

  y -= rowHeight + 24;

  // Ensure enough room for Summary + Highlighted CGPA box
  if (y - 140 < FOOTER_Y + 20) {
    page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    pages.push(page);
    y = PAGE_HEIGHT - 44;
  }

  // 4 & 5. Semester GPA + Previous Cumulative Totals + New Cumulative Totals
  const summaryBoxHeight = 96;
  const leftBoxWidth = CONTENT_WIDTH * 0.61;
  const rightBoxWidth = CONTENT_WIDTH - leftBoxWidth - 14;
  const rightBoxX = MARGIN_X + leftBoxWidth + 14;

  page.drawRectangle({
    x: MARGIN_X,
    y: y - summaryBoxHeight,
    width: leftBoxWidth,
    height: summaryBoxHeight,
    color: COLORS.slate100,
    borderColor: COLORS.slate200,
    borderWidth: 1,
  });

  page.drawText("Academic Summary", {
    x: MARGIN_X + 14,
    y: y - 20,
    font: fontBold,
    size: 11,
    color: COLORS.slate900,
  });

  page.drawText(`Semester GPA (${termTitle}):`, {
    x: MARGIN_X + 14,
    y: y - 40,
    font: fontRegular,
    size: 10,
    color: COLORS.slate700,
  });
  drawRightAlignedText(
    page,
    formatGPA(input.record.gpa),
    MARGIN_X + leftBoxWidth - 14,
    y - 40,
    fontBold,
    11,
    COLORS.indigoDark,
  );

  const prevLabel =
    input.previousTotals.count > 0
      ? `${input.previousTotals.totalCreditUnits} CU / ${input.previousTotals.totalQualityPoints} QP (${input.previousTotals.count} sem)`
      : "None (First Semester)";

  page.drawText("Previous Cumulative Totals:", {
    x: MARGIN_X + 14,
    y: y - 59,
    font: fontRegular,
    size: 9.5,
    color: COLORS.slate700,
  });
  drawRightAlignedText(
    page,
    prevLabel,
    MARGIN_X + leftBoxWidth - 14,
    y - 59,
    fontBold,
    9.5,
    COLORS.slate900,
  );

  const cumulativeCU =
    input.previousTotals.totalCreditUnits + input.record.totalCreditUnits;
  const cumulativeQP =
    input.previousTotals.totalQualityPoints + input.record.totalQualityPoints;

  page.drawText("New Cumulative Totals:", {
    x: MARGIN_X + 14,
    y: y - 78,
    font: fontRegular,
    size: 9.5,
    color: COLORS.slate700,
  });
  drawRightAlignedText(
    page,
    `${cumulativeCU} CU / ${cumulativeQP} QP`,
    MARGIN_X + leftBoxWidth - 14,
    y - 78,
    fontBold,
    9.5,
    COLORS.slate900,
  );

  // 6. Highlighted CGPA Box
  page.drawRectangle({
    x: rightBoxX,
    y: y - summaryBoxHeight,
    width: rightBoxWidth,
    height: summaryBoxHeight,
    color: COLORS.emeraldLight,
    borderColor: COLORS.emeraldBorder,
    borderWidth: 1.5,
  });

  drawCenteredText(
    page,
    "CUMULATIVE CGPA",
    rightBoxX + rightBoxWidth / 2,
    y - 26,
    fontBold,
    10,
    COLORS.emeraldDark,
  );

  drawCenteredText(
    page,
    formatGPA(input.record.cgpa),
    rightBoxX + rightBoxWidth / 2,
    y - 62,
    fontBold,
    28,
    COLORS.emeraldDark,
  );

  drawCenteredText(
    page,
    "Scale: 5.00",
    rightBoxX + rightBoxWidth / 2,
    y - 82,
    fontRegular,
    9,
    COLORS.emeraldDark,
  );

  // 7. Footer on every page
  pages.forEach((p, pageIdx) => {
    p.drawLine({
      start: { x: MARGIN_X, y: FOOTER_Y + 14 },
      end: { x: MARGIN_X + CONTENT_WIDTH, y: FOOTER_Y + 14 },
      thickness: 0.5,
      color: COLORS.slate200,
    });

    p.drawText(
      sanitizePdfText(
        `Generated: ${generatedLabel}  |  Last updated: ${updatedLabel}`,
      ),
      {
        x: MARGIN_X,
        y: FOOTER_Y,
        font: fontRegular,
        size: 8.5,
        color: COLORS.slate500,
      },
    );

    drawRightAlignedText(
      p,
      `CGPA Calculator  |  Page ${pageIdx + 1} of ${pages.length}`,
      MARGIN_X + CONTENT_WIDTH,
      FOOTER_Y,
      fontRegular,
      8.5,
      COLORS.slate500,
    );
  });

  return pdfDoc.save();
}
