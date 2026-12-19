/**
 * BulkActionsBar Component Tests
 */

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import BulkActionsBar from '../../components/BulkActionsBar';

describe('BulkActionsBar', () => {
  const mockOnDelete = jest.fn();
  const mockOnExport = jest.fn();
  const mockOnUpdate = jest.fn();
  const mockOnSelectAll = jest.fn();
  const mockOnDeselectAll = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders selected count out of total', () => {
    render(
      <BulkActionsBar
        selectedCount={5}
        totalCount={10}
        onBulkDelete={mockOnDelete}
        onBulkExport={mockOnExport}
      />
    );
    expect(screen.getByText(/5 of 10 selected/i)).toBeInTheDocument();
  });

  it('renders and triggers bulk delete', () => {
    render(
      <BulkActionsBar
        selectedCount={3}
        totalCount={10}
        onBulkDelete={mockOnDelete}
      />
    );
    const deleteButton = screen.getByTitle('Delete Selected');
    fireEvent.click(deleteButton);
    expect(mockOnDelete).toHaveBeenCalledTimes(1);
  });

  it('renders and triggers bulk export', () => {
    render(
      <BulkActionsBar
        selectedCount={3}
        totalCount={10}
        onBulkExport={mockOnExport}
      />
    );
    const exportButton = screen.getByTitle('Export Selected');
    fireEvent.click(exportButton);
    expect(mockOnExport).toHaveBeenCalledTimes(1);
  });

  it('renders and triggers bulk update', () => {
    render(
      <BulkActionsBar
        selectedCount={3}
        totalCount={10}
        onBulkUpdate={mockOnUpdate}
      />
    );
    const updateButton = screen.getByTitle('Bulk Update');
    fireEvent.click(updateButton);
    expect(mockOnUpdate).toHaveBeenCalledTimes(1);
  });

  it('calls onSelectAll when checkbox is checked', () => {
    render(
      <BulkActionsBar
        selectedCount={3}
        totalCount={10}
        isAllSelected={false}
        onSelectAll={mockOnSelectAll}
        onDeselectAll={mockOnDeselectAll}
      />
    );
    const checkbox = screen.getByRole('checkbox');
    fireEvent.click(checkbox);
    expect(mockOnSelectAll).toHaveBeenCalledTimes(1);
  });

  it('calls onDeselectAll when checkbox is unchecked', () => {
    render(
      <BulkActionsBar
        selectedCount={10}
        totalCount={10}
        isAllSelected={true}
        onSelectAll={mockOnSelectAll}
        onDeselectAll={mockOnDeselectAll}
      />
    );
    const checkbox = screen.getByRole('checkbox');
    fireEvent.click(checkbox);
    expect(mockOnDeselectAll).toHaveBeenCalledTimes(1);
  });

  it('does not render when selectedCount is 0', () => {
    const { container } = render(
      <BulkActionsBar
        selectedCount={0}
        totalCount={10}
        onBulkDelete={mockOnDelete}
      />
    );
    expect(container.firstChild).toBeNull();
  });
});
