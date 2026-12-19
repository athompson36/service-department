/**
 * Export Service
 * Handles safe data export to CSV, Excel, JSON, and PDF formats
 */

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function neutralizeFormula(value) {
  const str = String(value);
  return /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
}

function triggerDownload(blob, filename) {
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);

  if (typeof link.setAttribute === 'function') {
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
  } else {
    link.href = url;
    link.download = filename;
  }
  if (link.style) {
    link.style.visibility = 'hidden';
  }
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportToCSV(data, filename = 'export.csv') {
  if (!data || data.length === 0) {
    return false;
  }

  const headers = Object.keys(data[0]);
  const csvContent = [
    headers.join(','),
    ...data.map((row) =>
      headers
        .map((header) => {
          const value = row[header];
          if (value === null || value === undefined) return '';
          const safeValue = neutralizeFormula(value).replace(/"/g, '""');
          return safeValue.includes(',') || safeValue.includes('"') || safeValue.includes('\n')
            ? `"${safeValue}"`
            : safeValue;
        })
        .join(',')
    ),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, filename);
  return true;
}

export function exportToExcel(data, filename = 'export.xlsx') {
  const targetName = filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`;
  return exportToCSV(data, targetName.replace(/\.xlsx$/, '.csv'));
}

export function exportToPDF(data, filename = 'export.pdf', options = {}) {
  if (!data || data.length === 0) {
    return false;
  }

  const table = document.createElement('table');
  table.style.borderCollapse = 'collapse';
  table.style.width = '100%';

  const headers = Object.keys(data[0]);
  const thead = document.createElement('thead');
  const headerRow = document.createElement('tr');
  headers.forEach((header) => {
    const th = document.createElement('th');
    th.textContent = header;
    th.style.border = '1px solid #000';
    th.style.padding = '8px';
    headerRow.appendChild(th);
  });
  thead.appendChild(headerRow);
  table.appendChild(thead);

  const tbody = document.createElement('tbody');
  data.forEach((row) => {
    const tr = document.createElement('tr');
    headers.forEach((header) => {
      const td = document.createElement('td');
      td.textContent = row[header] ?? '';
      td.style.border = '1px solid #000';
      td.style.padding = '8px';
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });
  table.appendChild(tbody);

  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    return false;
  }

  printWindow.document.write(`
    <html>
      <head>
        <title>${escapeHtml(filename)}</title>
        <style>
          body { font-family: Arial, sans-serif; }
          table { border-collapse: collapse; width: 100%; }
          th, td { border: 1px solid #000; padding: 8px; text-align: left; }
          th { background-color: #f0f0f0; }
        </style>
      </head>
      <body>
        <h1>${escapeHtml(options.title || 'Export')}</h1>
        ${table.outerHTML}
      </body>
    </html>
  `);
  printWindow.document.close();
  printWindow.print();
  return true;
}

export function exportTableToCSV(tableElement, filename = 'table.csv') {
  if (!tableElement) return false;
  const rows = Array.from(tableElement.querySelectorAll('tr'));
  const csvContent = rows
    .map((row) => {
      const cols = Array.from(row.querySelectorAll('th, td'));
      return cols
        .map((col) => {
          const text = neutralizeFormula(col.textContent.trim());
          return text.includes(',') || text.includes('"') || text.includes('\n')
            ? `"${text.replace(/"/g, '""')}"`
            : text;
        })
        .join(',');
    })
    .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, filename);
  return true;
}

export function exportToJson(data, filename = 'export.json') {
  if (!data || (Array.isArray(data) && data.length === 0)) {
    return false;
  }

  const jsonContent = JSON.stringify(data, null, 2);
  const blob = new Blob([jsonContent], { type: 'application/json;charset=utf-8;' });
  triggerDownload(blob, filename);
  return true;
}

export const exportService = {
  exportToCsv: exportToCSV,
  exportToExcel: exportToExcel,
  exportToPdf: exportToPDF,
  exportToJson: exportToJson,
  exportTableToCsv: exportTableToCSV,
};
