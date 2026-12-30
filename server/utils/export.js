import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { formatDateDDMMYYYY, formatINR } from './ledger.js';

/**
 * Generates an official formatted Excel (.xlsx) bank statement buffer.
 */
export async function generateExcelStatement(statement, account) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'ArthaLedger';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Bank Statement', {
    views: [{ state: 'frozen', ySplit: 6 }],
  });

  sheet.columns = [
    { key: 'date', width: 15 },
    { key: 'id', width: 22 },
    { key: 'description', width: 42 },
    { key: 'credit', width: 18 },
    { key: 'debit', width: 18 },
    { key: 'balance', width: 20 },
  ];

  // Title Block
  sheet.mergeCells('A1:F1');
  const titleCell = sheet.getCell('A1');
  titleCell.value = 'ArthaLedger — Official Bank Statement';
  titleCell.font = { name: 'Calibri', size: 16, bold: true, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF342F2B' } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  sheet.getRow(1).height = 30;

  sheet.mergeCells('A2:F2');
  const subCell = sheet.getCell('A2');
  subCell.value = `${account.name} · Period: ${formatDateDDMMYYYY(statement.fromDate)} to ${formatDateDDMMYYYY(statement.toDate)} · Filter: ${statement.filterType}`;
  subCell.font = { name: 'Calibri', size: 10, color: { argb: 'FF57423C' } };
  subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFCF2EB' } };
  subCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  sheet.getRow(2).height = 20;

  // Summary strip
  sheet.getRow(4).values = [
    'Opening Balance',
    statement.openingBalance,
    'Period Credits',
    statement.periodCredit,
    'Period Debits / Closing',
    statement.closingBalance,
  ];
  sheet.getRow(4).font = { name: 'Calibri', size: 10, bold: true };
  sheet.getCell('B4').numFmt = '₹#,##0.00';
  sheet.getCell('D4').numFmt = '+₹#,##0.00';
  sheet.getCell('D4').font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF1B7F3B' } };
  sheet.getCell('F4').numFmt = '₹#,##0.00';
  sheet.getRow(4).height = 20;

  // Table Headers
  const headerRow = sheet.getRow(6);
  headerRow.values = ['Date', 'Transaction ID', 'Description', 'Credit (+)', 'Debit (−)', 'Running Balance'];
  headerRow.height = 24;
  headerRow.eachCell((cell, colNumber) => {
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF57423C' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFCF2EB' } };
    cell.alignment = {
      vertical: 'middle',
      horizontal: colNumber >= 4 ? 'right' : 'left',
    };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFDEC0B7' } },
      bottom: { style: 'medium', color: { argb: 'FF781F00' } },
    };
  });

  // Opening Balance row
  const openingRow = sheet.addRow([
    formatDateDDMMYYYY(statement.fromDate),
    'OPENING',
    'Opening Balance Brought Forward',
    null,
    null,
    statement.openingBalance,
  ]);
  openingRow.eachCell((cell, colNumber) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFDFBF7' } };
    cell.font = { name: 'Calibri', size: 10, bold: colNumber === 3 || colNumber === 6 };
    cell.alignment = { horizontal: colNumber >= 4 ? 'right' : 'left', vertical: 'middle' };
    cell.border = { bottom: { style: 'thin', color: { argb: 'FFDEC0B7' } } };
  });
  openingRow.getCell(6).numFmt = '₹#,##0.00';

  // Transaction rows
  for (const row of statement.rows) {
    const isCredit = row.type === 'CREDIT';
    const r = sheet.addRow([
      formatDateDDMMYYYY(row.date),
      row.id,
      row.description,
      isCredit ? row.amount : null,
      !isCredit ? -row.amount : null,
      row.balance,
    ]);
    r.height = 20;
    r.eachCell((cell, colNumber) => {
      cell.alignment = { horizontal: colNumber >= 4 ? 'right' : 'left', vertical: 'middle' };
      cell.border = { bottom: { style: 'thin', color: { argb: 'FFEAE1DA' } } };
      if (colNumber === 2) cell.font = { name: 'Consolas', size: 9, color: { argb: 'FF57423C' } };
      if (colNumber === 4 && isCredit) {
        cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF1B7F3B' } };
        cell.numFmt = '+₹#,##0.00';
      }
      if (colNumber === 5 && !isCredit) {
        cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFB3261E' } };
        cell.numFmt = '−₹#,##0.00';
      }
      if (colNumber === 6) {
        cell.font = { name: 'Calibri', size: 10, bold: true };
        cell.numFmt = '₹#,##0.00';
      }
    });
  }

  // Footer totals row
  const footerRow = sheet.addRow([
    '',
    '',
    `Period Totals & Closing Balance (${formatDateDDMMYYYY(statement.toDate)})`,
    statement.periodCredit,
    -statement.periodDebit,
    statement.closingBalance,
  ]);
  footerRow.height = 24;
  footerRow.eachCell((cell, colNumber) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFCF2EB' } };
    cell.border = {
      top: { style: 'medium', color: { argb: 'FFDEC0B7' } },
      bottom: { style: 'medium', color: { argb: 'FF342F2B' } },
    };
    cell.alignment = { horizontal: colNumber >= 4 ? 'right' : 'left', vertical: 'middle' };
    cell.font = { name: 'Calibri', size: 10, bold: true };
  });
  footerRow.getCell(4).numFmt = '+₹#,##0.00';
  footerRow.getCell(4).font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF1B7F3B' } };
  footerRow.getCell(5).numFmt = '−₹#,##0.00';
  footerRow.getCell(5).font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFB3261E' } };
  footerRow.getCell(6).numFmt = '₹#,##0.00';

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

/**
 * Generates an official formatted PDF bank statement buffer.
 * Uses standard Helvetica font (uses "INR" prefix safely because built-in Helvetica lacks the ₹ glyph).
 */
export function generatePdfStatement(statement, account) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 40 });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageWidth = doc.page.width;
    const contentWidth = pageWidth - 80;
    const left = 40;

    // Header masthead
    doc.rect(0, 0, pageWidth, 74).fill('#342F2B');
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(18).text('ArthaLedger', left, 20);
    doc.fillColor('#FFB59F').font('Helvetica').fontSize(9).text('PRIVATE LEDGER · OFFICIAL BANK STATEMENT', left, 42);
    doc
      .fillColor('#F9EFE8')
      .font('Helvetica')
      .fontSize(9)
      .text(
        `${formatDateDDMMYYYY(statement.fromDate)} to ${formatDateDDMMYYYY(statement.toDate)}`,
        left,
        28,
        { width: contentWidth, align: 'right' }
      );
    doc
      .fillColor('#FFB59F')
      .font('Helvetica')
      .fontSize(8)
      .text(`Generated: ${new Date().toLocaleDateString('en-IN')}`, left, 42, {
        width: contentWidth,
        align: 'right',
      });

    // Summary strip
    const sumY = 90;
    doc.rect(left, sumY, contentWidth, 48).fillAndStroke('#FCF2EB', '#DEC0B7');
    const colW = contentWidth / 4;
    const summaryItems = [
      ['OPENING BALANCE', `INR ${formatINR(statement.openingBalance)}`, '#1F1B17'],
      ['PERIOD CREDITS', `+INR ${formatINR(statement.periodCredit)}`, '#1B7F3B'],
      ['PERIOD DEBITS', `-INR ${formatINR(statement.periodDebit)}`, '#B3261E'],
      ['CLOSING BALANCE', `INR ${formatINR(statement.closingBalance)}`, '#1F1B17'],
    ];
    summaryItems.forEach(([label, val, color], i) => {
      const x = left + i * colW + 10;
      if (i > 0) {
        doc.moveTo(left + i * colW, sumY).lineTo(left + i * colW, sumY + 48).stroke('#DEC0B7');
      }
      doc.fillColor('#57423C').font('Helvetica').fontSize(7).text(label, x, sumY + 11, { width: colW - 16 });
      doc.fillColor(color).font('Helvetica-Bold').fontSize(10.5).text(val, x, sumY + 25, { width: colW - 16 });
    });

    doc
      .fillColor('#57423C')
      .font('Helvetica')
      .fontSize(8)
      .text(`${account.name}  |  Filter: ${statement.filterType}  |  ${statement.rows.length} entries`, left, sumY + 58);

    // Table geometry
    const cols = [
      { key: 'date', label: 'Date', width: 66, align: 'left' },
      { key: 'id', label: 'Transaction ID', width: 92, align: 'left' },
      { key: 'desc', label: 'Description', width: 147, align: 'left' },
      { key: 'credit', label: 'Credit (+)', width: 70, align: 'right' },
      { key: 'debit', label: 'Debit (-)', width: 70, align: 'right' },
      { key: 'balance', label: 'Balance', width: 70, align: 'right' },
    ];

    function drawTableHeader(y) {
      doc.rect(left, y, contentWidth, 22).fillAndStroke('#FCF2EB', '#DEC0B7');
      let cx = left;
      cols.forEach((c) => {
        doc
          .fillColor('#57423C')
          .font('Helvetica-Bold')
          .fontSize(7.5)
          .text(c.label, cx + 4, y + 7, { width: c.width - 8, align: c.align });
        cx += c.width;
      });
      return y + 22;
    }

    let y = drawTableHeader(164);

    function drawRow(cells, { bg = '#FFFFFF', bold = false } = {}) {
      if (y > doc.page.height - 80) {
        doc.addPage();
        y = drawTableHeader(40);
      }
      doc.rect(left, y, contentWidth, 20).fill(bg);
      doc.moveTo(left, y + 20).lineTo(left + contentWidth, y + 20).strokeColor('#EAE1DA').lineWidth(0.5).stroke();
      let cx = left;
      cols.forEach((c, i) => {
        const cell = cells[i];
        doc
          .fillColor(cell.color || '#1F1B17')
          .font(cell.font || (bold ? 'Helvetica-Bold' : 'Helvetica'))
          .fontSize(cell.size || 7.5)
          .text(cell.text, cx + 4, y + 6, { width: c.width - 8, align: c.align, ellipsis: true, lineBreak: false });
        cx += c.width;
      });
      y += 20;
    }

    // Opening row
    drawRow(
      [
        { text: formatDateDDMMYYYY(statement.fromDate) },
        { text: 'OPENING', font: 'Courier', color: '#57423C' },
        { text: 'Opening Balance Brought Forward', font: 'Helvetica-Bold' },
        { text: '—', color: '#8B716A' },
        { text: '—', color: '#8B716A' },
        { text: `INR ${formatINR(statement.openingBalance)}`, font: 'Helvetica-Bold' },
      ],
      { bg: '#FDFBF7', bold: true }
    );

    // Entries
    statement.rows.forEach((row, idx) => {
      const isCredit = row.type === 'CREDIT';
      drawRow(
        [
          { text: formatDateDDMMYYYY(row.date) },
          { text: row.id, font: 'Courier', size: 6.8, color: '#57423C' },
          { text: row.description },
          {
            text: isCredit ? `+${formatINR(row.amount)}` : '—',
            color: isCredit ? '#1B7F3B' : '#8B716A',
            font: isCredit ? 'Helvetica-Bold' : 'Helvetica',
          },
          {
            text: !isCredit ? `-${formatINR(row.amount)}` : '—',
            color: !isCredit ? '#B3261E' : '#8B716A',
            font: !isCredit ? 'Helvetica-Bold' : 'Helvetica',
          },
          { text: formatINR(row.balance), font: 'Helvetica-Bold' },
        ],
        { bg: idx % 2 === 1 ? '#FFFDFB' : '#FFFFFF' }
      );
    });

    // Totals row
    if (y > doc.page.height - 65) {
      doc.addPage();
      y = 40;
    }
    doc.rect(left, y, contentWidth, 24).fillAndStroke('#FCF2EB', '#DEC0B7');
    doc
      .fillColor('#1F1B17')
      .font('Helvetica-Bold')
      .fontSize(8)
      .text(
        `Period Totals & Closing Balance (${formatDateDDMMYYYY(statement.toDate)})`,
        left + 4,
        y + 8,
        { width: 300 }
      );
    doc
      .fillColor('#1B7F3B')
      .font('Helvetica-Bold')
      .fontSize(8)
      .text(`+${formatINR(statement.periodCredit)}`, left + 305, y + 8, { width: 66, align: 'right' });
    doc
      .fillColor('#B3261E')
      .font('Helvetica-Bold')
      .fontSize(8)
      .text(`-${formatINR(statement.periodDebit)}`, left + 375, y + 8, { width: 66, align: 'right' });
    doc
      .fillColor('#1F1B17')
      .font('Helvetica-Bold')
      .fontSize(8)
      .text(`INR ${formatINR(statement.closingBalance)}`, left + 445, y + 8, { width: 66, align: 'right' });

    doc
      .fillColor('#8B716A')
      .font('Helvetica')
      .fontSize(7)
      .text(
        'This is a computer-generated statement from ArthaLedger Private Ledger.',
        left,
        doc.page.height - 32,
        { width: contentWidth, align: 'center' }
      );

    doc.end();
  });
}
