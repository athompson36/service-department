/**
 * BulkActionsBar Component Tests
 */

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import BulkActionsBar from '../../components/BulkActionsBar';

describe('BulkActionsBar', () => {
  const mockOnDelete = jest.fn();
  const mockOnExport = jest.fn();
  const mockOnSelectAll = jest.fn();
  const mockOnDeselectAll = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders selected count', () => {
    render(
      <BulkActionsBar
        selectedCount={5}
        onDelete={mockOnDelete}
        onExport={mockOnExport}
      />
    );
    expect(screen.getByText(/5 selected/i)).toBeInTheDocument();
  });

  it('renders delete button when onDelete is provided', () => {
    render(
      <BulkActionsBar
        selectedCount={3}
        onDelete={mockOnDelete}
      />
    );
    expect(screen.getByText(/delete/i)).toBeInTheDocument();
  });

  it('calls onDelete when delete button is clicked', () => {
    render(
      <BulkActionsBar
        selectedCount={3}
        onDelete={mockOnDelete}
      />
    );
    const deleteButton = screen.getByText(/delete/i);
    fireEvent.click(deleteButton);
    expect(mockOnDelete).toHaveBeenCalledTimes(1);
  });

  it('renders export button when onExport is provided', () => {
    render(
      <BulkActionsBar
        selectedCount={3}
        onExport={mockOnExport}
      />
    );
    expect(screen.getByText(/export/i)).toBeInTheDocument();
  });

  it('calls onExport when export button is clicked', () => {
    render(
      <BulkActionsBar
        selectedCount={3}
        onExport={mockOnExport}
      />
    );
    const exportButton = screen.getByText(/export/i);
    fireEvent.click(exportButton);
    expect(mockOnExport).toHaveBeenCalledTimes(1);
  });

  it('renders select all button when onSelectAll is provided', () => {
    render(
      <BulkActionsBar
        selectedCount={3}
        onSelectAll={mockOnSelectAll}
      />
    );
    expect(screen.getByText(/select all/i)).toBeInTheDocument();
  });

  it('calls onSelectAll when select all button is clicked', () => {
    render(
      <BulkActionsBar
        selectedCount={3}
        onSelectAll={mockOnSelectAll}
      />
    );
    const selectAllButton = screen.getByText(/select all/i);
    fireEvent.click(selectAllButton);
    expect(mockOnSelectAll).toHaveBeenCalledTimes(1);
  });

  it('renders deselect all button when onDeselectAll is provided', () => {
    render(
      <BulkActionsBar
        selectedCount={3}
        onDeselectAll={mockOnDeselectAll}
      />
    );
    expect(screen.getByText(/deselect all/i)).toBeInTheDocument();
  });

  it('calls onDeselectAll when deselect all button is clicked', () => {
    render(
      <BulkActionsBar
        selectedCount={3}
        onDeselectAll={mockOnDeselectAll}
      />
    );
    const deselectAllButton = screen.getByText(/deselect all/i);
    fireEvent.click(deselectAllButton);
    expect(mockOnDeselectAll).toHaveBeenCalledTimes(1);
  });

  it('does not render when selectedCount is 0', () => {
    const { container } = render(
      <BulkActionsBar
        selectedCount={0}
        onDelete={mockOnDelete}
      />
    );
    expect(container.firstChild).toBeNull();
  });
});

