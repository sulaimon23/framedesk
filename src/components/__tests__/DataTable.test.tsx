import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DataTable } from '../data-table/DataTable';
import { paginationLabel, type ColumnDef, type DataTableProps } from '../data-table/types';

interface Row {
  id: string;
  name: string;
}
const columns: ColumnDef<Row>[] = [
  { id: 'name', header: 'Name', cell: (r) => r.name },
  { id: 'id', header: 'ID', cell: (r) => r.id },
];
const rows: Row[] = [
  { id: '1', name: 'Alpha' },
  { id: '2', name: 'Beta' },
];

function setup(props: Partial<DataTableProps<Row>> = {}) {
  return render(
    <DataTable<Row>
      columns={columns}
      rows={rows}
      rowKey={(r) => r.id}
      isLoading={false}
      isFetching={false}
      emptyState={<div>Nothing here</div>}
      {...props}
    />,
  );
}

describe('DataTable', () => {
  it('shows skeleton rows with the same column count when loading', () => {
    setup({ isLoading: true, rows: undefined });
    const skeletonRows = screen.getAllByTestId('skeleton-row');
    expect(skeletonRows.length).toBeGreaterThan(0);
    expect(skeletonRows[0]?.querySelectorAll('td')).toHaveLength(columns.length);
    expect(screen.queryByText('Alpha')).not.toBeInTheDocument();
  });

  it('keeps rows, sets aria-busy and shows progress bar while fetching', () => {
    const { container } = setup({ isFetching: true });
    expect(screen.getByText('Alpha')).toBeInTheDocument();
    expect(container.querySelector('[aria-busy="true"]')).toBeInTheDocument();
    expect(screen.getByTestId('progress-bar')).toBeInTheDocument();
  });

  it('has no progress bar or busy state when idle', () => {
    const { container } = setup();
    expect(screen.queryByTestId('progress-bar')).not.toBeInTheDocument();
    expect(container.querySelector('[aria-busy="true"]')).not.toBeInTheDocument();
  });

  it('shows emptyState for zero rows', () => {
    setup({ rows: [] });
    expect(screen.getByText('Nothing here')).toBeInTheDocument();
  });

  it('shows the error when there are no rows', async () => {
    const onRetry = vi.fn();
    setup({ rows: undefined, error: { title: 'Boom', description: 'Bad', onRetry } });
    expect(screen.getByRole('alert')).toHaveTextContent('Boom');
    await userEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(onRetry).toHaveBeenCalled();
  });

  it('does not show the error when rows exist', () => {
    setup({ error: { title: 'Boom' } });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByText('Alpha')).toBeInTheDocument();
  });

  it('activates a focused row with Enter and Space', async () => {
    const onRowClick = vi.fn();
    setup({ onRowClick });
    const row = screen.getByText('Alpha').closest('tr') as HTMLElement;
    expect(row).toHaveAttribute('tabindex', '0');
    row.focus();
    await userEvent.keyboard('{Enter}');
    expect(onRowClick).toHaveBeenCalledWith(rows[0]);
    await userEvent.keyboard(' ');
    expect(onRowClick).toHaveBeenCalledTimes(2);
  });

  it('renders pagination label', () => {
    setup({
      pagination: { page: 2, pageSize: 10, totalCount: 42, onPageChange: () => undefined },
    });
    expect(screen.getByText('Showing 11–20 of 42')).toBeInTheDocument();
  });
});

describe('paginationLabel', () => {
  it('clamps the last page and handles empty', () => {
    expect(paginationLabel(5, 10, 42)).toBe('Showing 41–42 of 42');
    expect(paginationLabel(1, 10, 0)).toBe('Showing 0 of 0');
  });
});
