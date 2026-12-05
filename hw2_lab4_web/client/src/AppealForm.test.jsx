import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import AppealForm from './AppealForm.jsx';
import { AppealFormProvider } from './AppealFormContext.js';
import App from './App.jsx';
import { getDossier, postAppeal } from './dossierApi.js';

vi.mock('./dossierApi.js', () => ({
  getDossier: vi.fn(),
  postAppeal: vi.fn(),
  TribunalApiError: class TribunalApiError extends Error {},
}));

afterEach(cleanup);

const demoDossiers = {
  himass: {
    dossier: {
      _id: 'd1', playerID: 'himass', displayName: 'Himass', demo: true, slaExpiresAt: null,
      case: { sanctionSeverity: 4, evidenceStrength: 2, precedentAlignment: 2, status: 'demo' },
    }, latestAppeal: null,
  },
  tanvuu: {
    dossier: {
      _id: 'd2', playerID: 'tanvuu', displayName: 'TanVuu', demo: true, slaExpiresAt: null,
      case: { sanctionSeverity: 2, evidenceStrength: 5, precedentAlignment: 5, status: 'demo' },
    }, latestAppeal: null,
  },
};

beforeEach(() => {
  getDossier.mockReset();
  postAppeal.mockReset();
  getDossier.mockImplementation(async (playerID) => {
    if (demoDossiers[playerID]) return demoDossiers[playerID];
    const error = new Error('No dossier exists for this player.');
    error.code = 'DOSSIER_NOT_FOUND';
    throw error;
  });
  postAppeal.mockImplementation(async (payload) => ({
    appeal: {
      appealID: `appeal-${payload.playerID}`,
      playerID: payload.playerID,
      submittedAt: new Date().toISOString(),
      slaExpiresAt: new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString(),
    },
  }));
});

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

async function openDossier(path) {
  const view = renderAt(path);
  await screen.findByRole('heading', { name: path.includes('tanvuu') ? 'TanVuu' : 'Himass' });
  return view;
}

function fillValidFields() {
  fireEvent.change(screen.getByLabelText('Appellant name'), { target: { value: 'Alex Example' } });
  fireEvent.change(screen.getByLabelText('Contact email'), { target: { value: 'alex@example.com' } });
  fireEvent.change(screen.getByLabelText('Grounds for appeal'), {
    target: { value: 'This is a sufficiently detailed explanation of the appeal grounds.' },
  });
  fireEvent.change(screen.getByLabelText('Requested outcome'), {
    target: { value: 'Please review the submitted case materials.' },
  });
}

describe('AppealForm API submission', () => {
  it('connects every control to its label and hint text', async () => {
    await openDossier('/dossier/himass');
    const labels = [
      'Appellant name',
      'Contact email',
      'Grounds for appeal',
      'Requested outcome',
      'Evidence links (optional)',
    ];

    for (const label of labels) {
      const field = screen.getByLabelText(label);
      const descriptionIDs = field.getAttribute('aria-describedby').split(' ');
      expect(descriptionIDs.every((id) => document.getElementById(id))).toBe(true);
      expect(field.getAttribute('aria-invalid')).toBe('false');
    }
  });

  it('shows required errors and focuses the first invalid field on submit', async () => {
    await openDossier('/dossier/himass');
    const nameField = screen.getByLabelText('Appellant name');

    fireEvent.click(screen.getByRole('button', { name: 'Submit appeal' }));

    expect(nameField.getAttribute('aria-invalid')).toBe('true');
    expect(nameField.getAttribute('aria-describedby')).toContain('appellantName-error');
    expect(document.activeElement).toBe(nameField);
    expect(screen.getByText('Enter a name between 2 and 80 characters.')).toBeTruthy();
    expect(postAppeal).not.toHaveBeenCalled();
  });

  it('validates while editing and clears the error when corrected', async () => {
    await openDossier('/dossier/himass');
    const nameField = screen.getByLabelText('Appellant name');
    fireEvent.change(nameField, { target: { value: 'A' } });
    expect(nameField.getAttribute('aria-invalid')).toBe('true');

    fireEvent.change(nameField, { target: { value: 'Alex Example' } });
    expect(nameField.getAttribute('aria-invalid')).toBe('false');
    expect(nameField.getAttribute('aria-describedby')).not.toContain('appellantName-error');
  });

  it('posts the active dossier ID and shows the returned appeal ID', async () => {
    const onValidSubmit = vi.fn().mockResolvedValue({ appeal: { appealID: 'appeal-tanvuu' } });
    render(
      <AppealFormProvider playerID="tanvuu">
        <AppealForm onValidSubmit={onValidSubmit} />
      </AppealFormProvider>,
    );
    fillValidFields();
    fireEvent.click(screen.getByRole('button', { name: 'Submit appeal' }));

    expect(await screen.findByRole('status')).toBeTruthy();
    expect(onValidSubmit).toHaveBeenCalledWith({
      playerID: 'tanvuu',
      appellantName: 'Alex Example',
      contactEmail: 'alex@example.com',
      grounds: 'This is a sufficiently detailed explanation of the appeal grounds.',
      requestedOutcome: 'Please review the submitted case materials.',
      evidenceUrls: [],
    });
    expect(screen.getByRole('status').textContent).toContain('appeal-tanvuu');
  });

  it('keeps separate drafts when switching dossiers and submits only for the active player', async () => {
    await openDossier('/dossier/himass');
    fireEvent.change(screen.getByLabelText('Appellant name'), { target: { value: 'Himass draft' } });

    const navigation = within(screen.getByRole('navigation', { name: 'Player dossiers' }));
    fireEvent.click(navigation.getByRole('link', { name: /tanvuu/i }));
    await screen.findByRole('heading', { name: 'TanVuu' });
    expect(screen.getByLabelText('Appellant name').value).toBe('');
    fireEvent.change(screen.getByLabelText('Appellant name'), { target: { value: 'TanVuu draft' } });

    fireEvent.click(navigation.getByRole('link', { name: /himass/i }));
    await screen.findByRole('heading', { name: 'Himass' });
    expect(screen.getByLabelText('Appellant name').value).toBe('Himass draft');
    fillValidFields();
    fireEvent.click(screen.getByRole('button', { name: 'Submit appeal' }));

    await screen.findByText(/Appeal submitted successfully for himass/);
    expect(postAppeal).toHaveBeenCalledWith(expect.objectContaining({ playerID: 'himass' }));
  });

  it('blocks repeated submits while a request is pending', async () => {
    await openDossier('/dossier/himass');
    let resolveRequest;
    postAppeal.mockImplementationOnce(() => new Promise((resolve) => { resolveRequest = resolve; }));
    fillValidFields();
    fireEvent.click(screen.getByRole('button', { name: 'Submit appeal' }));

    const pendingButton = screen.getByRole('button', { name: 'Sending appeal...' });
    expect(pendingButton.disabled).toBe(true);
    fireEvent.submit(pendingButton.closest('form'));
    expect(postAppeal).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveRequest({ appeal: { appealID: 'appeal-once' } });
    });
    expect(await screen.findByText(/appeal-once/)).toBeTruthy();
    expect(postAppeal).toHaveBeenCalledTimes(1);
  });

  it('preserves the draft after a network failure and allows retry', async () => {
    await openDossier('/dossier/himass');
    postAppeal.mockRejectedValueOnce(new Error('Connection unavailable'));
    fillValidFields();
    fireEvent.click(screen.getByRole('button', { name: 'Submit appeal' }));

    expect(await screen.findByText('Connection unavailable')).toBeTruthy();
    expect(screen.getByLabelText('Appellant name').value).toBe('Alex Example');
    fireEvent.click(screen.getByRole('button', { name: 'Submit appeal' }));
    expect(await screen.findByText(/Appeal submitted successfully/)).toBeTruthy();
    expect(postAppeal).toHaveBeenCalledTimes(2);
  });
});
