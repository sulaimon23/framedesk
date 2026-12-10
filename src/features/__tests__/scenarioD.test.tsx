import { screen, within } from '@testing-library/react';
import { renderWithProviders } from '@/test/renderWithProviders';

describe('Scenario D: publishing while processing', () => {
  it('disables Publish with the processing reason and shows the PROCESSING badge', async () => {
    const { user, store, operations } = renderWithProviders({
      route: '/w/ws-northwind/content/nw-3',
    });
    expect(await screen.findByRole('heading', { level: 1, name: 'Keynote 2026' })).toBeVisible();

    const publish = await screen.findByRole('button', { name: 'Publish' });
    expect(publish).toHaveAttribute('aria-disabled', 'true');
    expect(publish).toHaveAccessibleDescription(
      'Publishing is unavailable while the video is processing',
    );
    expect(screen.getAllByText('Processing').length).toBeGreaterThan(0);
    expect(screen.getAllByTestId('pulse-dot').length).toBeGreaterThan(0);

    // Clicking an aria-disabled button does nothing: no mutation is sent.
    await user.click(publish);
    expect(operations).not.toContain('PublishContent');
    expect(store.content.get('nw-3')!.publicationStatus).toBe('DRAFT');
  });

  it('explains failed processing', async () => {
    renderWithProviders({ route: '/w/ws-northwind/content/nw-5' });
    const publish = await screen.findByRole('button', { name: 'Publish' });
    expect(publish).toHaveAccessibleDescription('Processing failed; reprocess before publishing');
  });

  it('handles INVALID_STATE from the server when the UI thought it was publishable', async () => {
    const { user, store } = renderWithProviders({ route: '/w/ws-northwind/content/nw-6' });
    const publish = await screen.findByRole('button', { name: 'Publish' });
    expect(publish).not.toHaveAttribute('aria-disabled');

    // The item goes back to processing behind the UI's back.
    store.content.get('nw-6')!.processingStatus = 'PROCESSING';
    await user.click(publish);

    expect(
      await screen.findByText("This item can't be published until processing completes."),
    ).toBeInTheDocument();
    // The item is re-read, so the real processing state shows and Publish re-gates.
    const metadata = screen.getByText('Publication').closest('dl')!;
    expect(await within(metadata).findByText('Processing', { selector: 'span' })).toBeVisible();
    expect(within(metadata).getByText('Draft')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Publish' })).toHaveAccessibleDescription(
      /while the image is processing/,
    );
  });
});
