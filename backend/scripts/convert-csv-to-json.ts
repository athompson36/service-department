/**
 * Convert CSV material list to JSON format for import
 */

import * as fs from 'fs';
import * as path from 'path';

interface CSVRow {
  'Item #': string;
  'Name': string;
  'Description': string;
  'Category': string;
  'Default Unit': string;
  'Size': string;
  'Type': string;
  'Material': string;
  'Notes': string;
}

function parseCSV(csvContent: string): CSVRow[] {
  const lines = csvContent.split('\n').filter(line => line.trim());
  if (lines.length === 0) return [];

  // Parse header
  const headers = lines[0].split(',').map(h => h.trim());
  
  // Parse rows
  const rows: CSVRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const values = lines[i].split(',').map(v => v.trim());
    if (values.length === 0 || !values[0]) continue; // Skip empty rows
    
    const row: any = {};
    headers.forEach((header, index) => {
      row[header] = values[index] || '';
    });
    rows.push(row as CSVRow);
  }
  
  return rows;
}

function convertToImportFormat(csvRows: CSVRow[]): any[] {
  return csvRows.map(row => {
    const metadata: any = {
      originalSource: 'material_list_database.pdf',
    };
    
    if (row.Size) metadata.size = row.Size;
    if (row.Type) metadata.type = row.Type;
    if (row.Material) metadata.material = row.Material;
    if (row.Notes) metadata.notes = row.Notes;
    
    return {
      itemNumber: row['Item #'] || '',
      name: row.Name || '',
      description: row.Description || row.Name || '',
      category: row.Category || 'Uncategorized',
      defaultUnit: row['Default Unit'] || 'each',
      metadata,
    };
  });
}

async function main() {
  const csvPath = path.join(__dirname, '../../service-dep-docs/material_list_parsed.csv');
  const jsonPath = path.join(__dirname, '../../service-dep-docs/material_list_from_csv.json');
  
  console.log('Reading CSV file...');
  const csvContent = fs.readFileSync(csvPath, 'utf-8');
  
  console.log('Parsing CSV...');
  const csvRows = parseCSV(csvContent);
  console.log(`Found ${csvRows.length} rows`);
  
  console.log('Converting to import format...');
  const jsonData = convertToImportFormat(csvRows);
  
  console.log('Writing JSON file...');
  fs.writeFileSync(jsonPath, JSON.stringify(jsonData, null, 2));
  
  console.log(`✅ Converted ${jsonData.length} materials to ${jsonPath}`);
}

if (require.main === module) {
  main().catch(console.error);
}

