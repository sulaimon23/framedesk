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

  it('rows are a mouse-only click target: no role, not focusable', async () => {
    const onRowClick = vi.fn();
    setup({ onRowClick });
    const row = screen.getByText('Alpha').closest('tr') as HTMLElement;
    expect(row).not.toHaveAttribute('role');
    expect(row).not.toHaveAttribute('tabindex');
    expect(screen.queryByRole('button', { name: /Alpha/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByText('Alpha'));
    expect(onRowClick).toHaveBeenCalledWith(rows[0]);
  });

  it('leaves clicks on a link inside the row to the link', async () => {
    const onRowClick = vi.fn();
    const onLinkClick = vi.fn((e: { preventDefault(): void }) => e.preventDefault());
    setup({
      onRowClick,
      columns: [
        {
          id: 'name',
          header: 'Name',
          cell: (r) => (
            <a href={`#${r.id}`} onClick={onLinkClick}>
              {r.name}
            </a>
          ),
        },
      ],
    });
    await userEvent.click(screen.getByRole('link', { name: 'Alpha' }));
    expect(onLinkClick).toHaveBeenCalledTimes(1);
    expect(onRowClick).not.toHaveBeenCalled();
  });

  it('wraps mobile cards in a button that opens the row', async () => {
    const onRowClick = vi.fn();
    setup({ onRowClick, renderCard: (r) => <span>Card {r.name}</span> });
    const card = screen.getByRole('button', { name: 'Card Beta' });
    expect(card).toHaveAttribute('type', 'button');
    await userEvent.click(card);
    expect(onRowClick).toHaveBeenCalledWith(rows[1]);
    card.focus();
    await userEvent.keyboard('{Enter}');
    expect(onRowClick).toHaveBeenCalledTimes(2);
  });

  it('renders cards without a button when rows are not clickable', () => {
    setup({ renderCard: (r) => <span>Card {r.name}</span> });
    expect(screen.getByText('Card Alpha')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Card Alpha' })).not.toBeInTheDocument();
  });

  it('keeps stale rows dimmed under a persistent banner with retry', async () => {
    const onRetry = vi.fn();
    const { container } = setup({ stale: { message: 'Could not refresh', onRetry } });
    expect(screen.getByText('Alpha')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Could not refresh');
    expect(container.querySelector('[data-stale="true"]')).toHaveClass('opacity-60');
    await userEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(onRetry).toHaveBeenCalled();
  });

  it('ignores `stale` when there are no rows to keep', () => {
    setup({ rows: [], stale: { message: 'Could not refresh', onRetry: () => undefined } });
    expect(screen.queryByText('Could not refresh')).not.toBeInTheDocument();
    expect(screen.getByText('Nothing here')).toBeInTheDocument();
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

  it('does not produce an inverted range past the last page', () => {
    expect(paginationLabel(6, 10, 42)).toBe('Showing 0 of 42');
    expect(paginationLabel(2, 10, 0)).toBe('Showing 0 of 0');
  });
});
