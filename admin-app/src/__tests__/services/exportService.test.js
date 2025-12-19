/**
 * Export Service Tests
 */

import { exportService } from '../../services/exportService';

// Mock Blob and URL
global.Blob = jest.fn((content, options) => ({
  content,
  options,
  size: JSON.stringify(content).length,
  type: options?.type || 'text/plain',
}));

global.URL.createObjectURL = jest.fn((blob) => `blob:${blob.type}`);
global.URL.revokeObjectURL = jest.fn();

// Mock document.createElement and appendChild
const mockAnchor = {
  click: jest.fn(),
  href: '',
  download: '',
};
global.document.createElement = jest.fn((tag) => {
  if (tag === 'a') {
    return mockAnchor;
  }
  return {};
});
global.document.body.appendChild = jest.fn();
global.document.body.removeChild = jest.fn();

describe('exportService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAnchor.click.mockClear();
    mockAnchor.href = '';
    mockAnchor.download = '';
  });

  describe('exportToJson', () => {
    it('creates JSON blob and triggers download', () => {
      const data = { test: 'data' };
      exportService.exportToJson(data, 'test.json');

      expect(global.Blob).toHaveBeenCalledWith(
        [JSON.stringify(data, null, 2)],
        { type: 'application/json' }
      );
      expect(mockAnchor.download).toBe('test.json');
      expect(mockAnchor.click).toHaveBeenCalled();
    });

    it('uses default filename when not provided', () => {
      const data = { test: 'data' };
      exportService.exportToJson(data);

      expect(mockAnchor.download).toContain('.json');
    });
  });

  describe('exportToCsv', () => {
    it('converts array of objects to CSV', () => {
      const data = [
        { name: 'John', age: 30 },
        { name: 'Jane', age: 25 },
      ];
      exportService.exportToCsv(data, 'test.csv');

      expect(global.Blob).toHaveBeenCalled();
      const blobCall = global.Blob.mock.calls[0][0][0];
      expect(blobCall).toContain('name,age');
      expect(blobCall).toContain('John,30');
      expect(mockAnchor.download).toBe('test.csv');
    });

    it('handles empty array', () => {
      exportService.exportToCsv([], 'empty.csv');
      expect(global.Blob).toHaveBeenCalled();
    });

    it('handles nested objects', () => {
      const data = [
        { name: 'John', address: { city: 'NYC' } },
      ];
      exportService.exportToCsv(data, 'nested.csv');
      expect(global.Blob).toHaveBeenCalled();
    });
  });

  describe('exportToExcel', () => {
    it('creates Excel file', () => {
      const data = [{ name: 'John', age: 30 }];
      exportService.exportToExcel(data, 'test.xlsx');

      expect(global.Blob).toHaveBeenCalled();
      expect(mockAnchor.download).toBe('test.xlsx');
    });
  });
});

