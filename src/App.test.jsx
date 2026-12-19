import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const mocks = vi.hoisted(() => ({
  useQuery: vi.fn(),
  useLazyQuery: vi.fn(),
  useMutation: vi.fn(),
  fetchCompany: vi.fn(),
  refetchCompanies: vi.fn(),
  addCompany: vi.fn(),
  deleteCompany: vi.fn(),
}));

vi.mock('@apollo/client', () => ({
  gql: (strings, ...values) =>
    strings.reduce((text, value, index) => text + value + (values[index] ?? ''), ''),
}));

vi.mock('@apollo/client/react', () => ({
  useQuery: mocks.useQuery,
  useLazyQuery: mocks.useLazyQuery,
  useMutation: mocks.useMutation,
}));

import App from './App.jsx';

describe('App', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.useQuery.mockReturnValue({
      loading: false,
      error: undefined,
      refetch: mocks.refetchCompanies,
      data: {
        Comapny: [
          { id: 'company-1', Name: 'Acme' },
          { id: 'company-2', Name: 'Globex' },
        ],
        Comapny_aggregate: {
          aggregate: { count: 2 },
        },
      },
    });
    mocks.fetchCompany.mockResolvedValue({});
    mocks.refetchCompanies.mockResolvedValue({});
    mocks.useLazyQuery.mockReturnValue([
      mocks.fetchCompany,
      {
        loading: false,
        error: undefined,
        data: { Comapny_by_pk: { id: 'company-1', Name: 'Acme' } },
      },
    ]);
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

  it('paginates the company list', async () => {
    const companies = Array.from({ length: 12 }, (_, index) => ({
      id: `company-${index + 1}`,
      Name: `Company ${index + 1}`,
    }));
    mocks.useQuery.mockReturnValue({
      loading: false,
      error: undefined,
      data: {
        Comapny: companies,
        Comapny_aggregate: {
          aggregate: { count: 12 },
        },
      },
    });
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByText('Page 1 of 2')).toBeInTheDocument();
    expect(screen.getByText('1-10 of 12')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Next' }));

    expect(screen.getByText('Page 2 of 2')).toBeInTheDocument();
    expect(screen.getByText('11-12 of 12')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    expect(mocks.useQuery.mock.calls.at(-1)).toEqual([
      expect.anything(),
      {
        variables: { limit: 10, offset: 10, search: '%%' },
      },
    ]);
  });

  it('searches companies by name', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.type(screen.getByRole('searchbox', { name: 'Search companies' }), 'Ac');

    expect(mocks.useQuery.mock.calls.at(-1)).toEqual([
      expect.anything(),
      {
        variables: { limit: 10, offset: 0, search: '%Ac%' },
      },
    ]);
  });

  it('keeps search input focus while search results are loading', async () => {
    mocks.useQuery.mockReturnValue({
      loading: true,
      error: undefined,
      data: undefined,
    });
    const user = userEvent.setup();
    render(<App />);

    const searchInput = screen.getByRole('searchbox', {
      name: 'Search companies',
    });
    await user.type(searchInput, 'Ac');

    expect(searchInput).toHaveFocus();
    expect(screen.getByText('Loading companies...')).toBeInTheDocument();
  });

  it('shows an individual company in a modal and closes it', async () => {
    const user = userEvent.setup();
    render(<App />);

    const acmeRow = screen.getByText('Acme').closest('li');
    await user.click(within(acmeRow).getByRole('button', { name: 'View' }));

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: 'Company Details' })).toBeInTheDocument();
    expect(within(dialog).getByText('Acme')).toBeInTheDocument();
    expect(within(dialog).getByText('company-1')).toBeInTheDocument();
    expect(mocks.fetchCompany).toHaveBeenCalledWith({
      variables: { id: 'company-1' },
      fetchPolicy: 'network-only',
    });

    await user.click(within(dialog).getByRole('button', { name: 'Close' }));

    expect(screen.getByText('Acme')).toBeInTheDocument();
    expect(screen.getByText('Globex')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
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
    expect(mocks.refetchCompanies).toHaveBeenCalledWith({
      limit: 10,
      offset: 0,
      search: '%%',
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
