import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const mocks = vi.hoisted(() => ({
  useQuery: vi.fn(),
  useMutation: vi.fn(),
  addCompany: vi.fn(),
  deleteCompany: vi.fn(),
}));

vi.mock('@apollo/client', () => ({
  gql: (strings, ...values) =>
    strings.reduce((text, value, index) => text + value + (values[index] ?? ''), ''),
}));

vi.mock('@apollo/client/react', () => ({
  useQuery: mocks.useQuery,
  useMutation: mocks.useMutation,
}));

import App from './App.jsx';

describe('App', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.useQuery.mockReturnValue({
      loading: false,
      error: undefined,
      data: {
        Comapny: [
          { id: 'company-1', Name: 'Acme' },
          { id: 'company-2', Name: 'Globex' },
        ],
      },
    });
    mocks.addCompany.mockResolvedValue({});
    mocks.deleteCompany.mockResolvedValue({});
    mocks.useMutation.mockImplementation((document) => {
      if (document.includes('AddCompany')) {
        return [mocks.addCompany, { loading: false }];
      }
      return [mocks.deleteCompany, { loading: false }];
    });
  });

  it('renders the company list', () => {
    render(<App />);

    expect(screen.getByRole('heading', { name: 'Company List' })).toBeInTheDocument();
    expect(screen.getByText('Acme')).toBeInTheDocument();
    expect(screen.getByText('Globex')).toBeInTheDocument();
  });

  it('adds a company and clears the input', async () => {
    const user = userEvent.setup();
    render(<App />);

    const input = screen.getByPlaceholderText('Enter company name...');
    await user.type(input, 'Initech');
    await user.click(screen.getByRole('button', { name: 'Add New Company' }));

    expect(mocks.addCompany).toHaveBeenCalledWith({
      variables: { Name: 'Initech' },
    });
    expect(input).toHaveValue('');
  });

  it('opens the delete dialog and deletes the selected company', async () => {
    const user = userEvent.setup();
    render(<App />);

    const acmeRow = screen.getByText('Acme').closest('li');
    await user.click(within(acmeRow).getByRole('button', { name: 'Delete' }));

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Are you sure you want to delete Acme?')).toBeInTheDocument();

    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));

    expect(mocks.deleteCompany).toHaveBeenCalledWith({
      variables: { id: 'company-1' },
    });
  });
});
