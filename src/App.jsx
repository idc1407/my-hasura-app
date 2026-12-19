import React, { useState } from 'react';
import { gql } from '@apollo/client';
import {
  useApolloClient,
  useQuery,
  useLazyQuery,
  useMutation,
} from '@apollo/client/react';
import Modal from './components/Modal.jsx';
import CompanyDetails from './components/CompanyDetails.jsx';
import './App.css';

// 1. Fetch rows from your Comapny table
const PAGE_SIZE = 10;

const GET_COMPANIES = gql`
  query MyQuery($limit: Int!, $offset: Int!, $search: String!) {
    Comapny(
      limit: $limit
      offset: $offset
      order_by: { Name: asc }
      where: { Name: { _ilike: $search } }
    ) {
      Name
      id
    }
    Comapny_aggregate(where: { Name: { _ilike: $search } }) {
      aggregate {
        count
      }
    }
  }
`;

const GET_COMPANY_POSITION = gql`
  query GetCompanyPosition($name: String!, $search: String!) {
    Comapny_aggregate(
      where: {
        _and: [
          { Name: { _ilike: $search } }
          { Name: { _lt: $name } }
        ]
      }
    ) {
      aggregate {
        count
      }
    }
  }
`;

const GET_COMPANY_BY_ID = gql`
  query GetCompanyById($id: uuid!) {
    Comapny_by_pk(id: $id) {
      Name
      id
    }
  }
`;

// 2. Insert a new row into your Comapny table
const ADD_COMPANY = gql`
  mutation AddCompany($Name: String!) {
    insert_Comapny_one(object: { Name: $Name }) {
      id
      Name
    }
  }
`;

// 3. Delete a company by primary key
const DELETE_COMPANY = gql`
  mutation DeleteCompany($id: uuid!) {
    delete_Comapny_by_pk(id: $id) {
      id
      Name
    }
  }
`;

export default function App() {
  const [companyName, setCompanyName] = useState('');
  const [companyToDelete, setCompanyToDelete] = useState(null);
  const [selectedCompanyId, setSelectedCompanyId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [addError, setAddError] = useState('');
  const [pageIndex, setPageIndex] = useState(0);
  const [searchTerm, setSearchTerm] = useState('');
  const client = useApolloClient();

  // Load data on page load
  const { loading, error, data, refetch: refetchCompanies } = useQuery(GET_COMPANIES, {
    variables: {
      limit: PAGE_SIZE,
      offset: pageIndex * PAGE_SIZE,
      search: `%${searchTerm}%`,
    },
  });
  const [
    fetchCompany,
    {
      loading: loadingCompany,
      error: companyDetailsError,
      data: companyDetailsData,
    },
  ] = useLazyQuery(GET_COMPANY_BY_ID);

  // Add a new company and refresh the list
  const [addCompany, { loading: adding }] = useMutation(ADD_COMPANY);

  const [deleteCompany] = useMutation(DELETE_COMPANY, {
    refetchQueries: [
      {
        query: GET_COMPANIES,
        variables: {
          limit: PAGE_SIZE,
          offset: pageIndex * PAGE_SIZE,
          search: `%${searchTerm}%`,
        },
      },
    ],
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!companyName.trim()) return;
    setAddError('');
    let companyWasAdded = false;
    try {
      const { data: mutationData } = await addCompany({
        variables: { Name: companyName },
      });
      const addedCompany = mutationData?.insert_Comapny_one;
      if (!addedCompany) {
        throw new Error('The server did not return the added company.');
      }
      companyWasAdded = true;
      setCompanyName('');

      const search = '%%';
      const { data: positionData } = await client.query({
        query: GET_COMPANY_POSITION,
        variables: {
          name: addedCompany.Name,
          search,
        },
        fetchPolicy: 'network-only',
      });
      const precedingCount =
        positionData?.Comapny_aggregate?.aggregate?.count;
      if (typeof precedingCount !== 'number') {
        throw new Error('The server did not return the company position.');
      }

      const newPageIndex = Math.floor(precedingCount / PAGE_SIZE);
      setSearchTerm('');
      setPageIndex(newPageIndex);
      await refetchCompanies({
        limit: PAGE_SIZE,
        offset: newPageIndex * PAGE_SIZE,
        search,
      });
    } catch (error) {
      setAddError(
        companyWasAdded
          ? `Company added, but the list could not be refreshed: ${error.message}`
          : `Add failed: ${error.message}`,
      );
    }
  };

  const handleViewCompany = (id) => {
    setSelectedCompanyId(id);
    fetchCompany({ variables: { id }, fetchPolicy: 'network-only' });
  };

  const handleDelete = async () => {
    if (!companyToDelete) return;
    setDeleteError('');
    setDeletingId(companyToDelete.id);
    try {
      await deleteCompany({ variables: { id: companyToDelete.id } });
      setCompanyToDelete(null);
      const remainingCount = Math.max(
        0,
        (data?.Comapny_aggregate?.aggregate?.count ?? 0) - 1,
      );
      const remainingPageCount = Math.max(1, Math.ceil(remainingCount / PAGE_SIZE));
      setPageIndex((currentPage) => Math.min(currentPage, remainingPageCount - 1));
    } catch (error) {
      setDeleteError(error.message);
    } finally {
      setDeletingId(null);
    }
  };

  if (error) return <p style={{ padding: '2rem', color: 'red' }}>Error: {error.message}</p>;

  const totalCount = data?.Comapny_aggregate?.aggregate?.count ?? 0;
  const pageCount = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const visibleStart = totalCount === 0 ? 0 : pageIndex * PAGE_SIZE + 1;
  const visibleEnd = Math.min((pageIndex + 1) * PAGE_SIZE, totalCount);

  return (
    <main className="app-content">
      <h1>Company List</h1>

      <form onSubmit={handleSubmit} style={{ marginBottom: '1.5rem' }}>
        <input
          type="text"
          value={companyName}
          onChange={(e) => setCompanyName(e.target.value)}
          placeholder="Enter company name..."
          style={{ padding: '0.5rem', marginRight: '0.5rem' }}
        />
        <button type="submit" disabled={adding} style={{ padding: '0.5rem 1rem' }}>
          {adding ? 'Adding...' : 'Add New Company'}
        </button>
      </form>

      {addError && <p role="alert">{addError}</p>}

      <div className="company-search">
        <label htmlFor="company-search">Search companies</label>
        <input
          id="company-search"
          type="search"
          value={searchTerm}
          onChange={(event) => {
            setSearchTerm(event.target.value);
            setPageIndex(0);
          }}
          placeholder="Search by company name..."
        />
      </div>

      {deleteError && (
        <p style={{ color: 'red' }}>Delete failed: {deleteError}</p>
      )}

      {loading ? (
        <p aria-live="polite">Loading companies...</p>
      ) : data?.Comapny?.length === 0 ? (
        <p>
          {searchTerm
            ? `No companies match "${searchTerm}".`
            : 'No companies found yet. Add one above!'}
        </p>
      ) : (
        <ul className="company-list">
          {data?.Comapny?.map((item) => (
            <li key={item.id}>
              <strong title={`ID: ${item.id}`}>{item.Name}</strong>
              <button
                type="button"
                onClick={() => handleViewCompany(item.id)}
                style={{ marginLeft: '0.75rem' }}
              >
                View
              </button>
              <button
                type="button"
                onClick={() => {
                  setDeleteError('');
                  setCompanyToDelete(item);
                }}
                disabled={deletingId === item.id}
                style={{ marginLeft: '0.75rem', color: 'red' }}
              >
                {deletingId === item.id ? 'Deleting...' : 'Delete'}
              </button>
            </li>
          ))}
        </ul>
      )}

      {totalCount > 0 && (
        <nav className="pagination" aria-label="Company list pagination">
          <button
            type="button"
            onClick={() => setPageIndex((currentPage) => Math.max(0, currentPage - 1))}
            disabled={pageIndex === 0}
          >
            Previous
          </button>
          <span aria-live="polite">
            Page {pageIndex + 1} of {pageCount}
          </span>
          <button
            type="button"
            onClick={() =>
              setPageIndex((currentPage) =>
                Math.min(pageCount - 1, currentPage + 1),
              )
            }
            disabled={pageIndex >= pageCount - 1}
          >
            Next
          </button>
          <span className="pagination-range">
            {visibleStart}-{visibleEnd} of {totalCount}
          </span>
        </nav>
      )}

      <Modal
        isOpen={Boolean(selectedCompanyId)}
        onClose={() => setSelectedCompanyId(null)}
        title="Company Details"
        dialogClassName="company-details-modal"
      >
        {loadingCompany && <p>Loading company...</p>}
        {companyDetailsError && (
          <p role="alert">Error loading company: {companyDetailsError.message}</p>
        )}
        {!loadingCompany &&
          !companyDetailsError &&
          companyDetailsData?.Comapny_by_pk?.id === selectedCompanyId && (
            <CompanyDetails
              company={companyDetailsData.Comapny_by_pk}
              onClose={() => setSelectedCompanyId(null)}
            />
          )}
        {!loadingCompany &&
          !companyDetailsError &&
          companyDetailsData?.Comapny_by_pk === null && (
            <p>Company not found.</p>
          )}
        {selectedCompanyId &&
          !loadingCompany &&
          !companyDetailsError &&
          companyDetailsData?.Comapny_by_pk?.id !== selectedCompanyId &&
          companyDetailsData?.Comapny_by_pk !== null && <p>Loading company...</p>}
      </Modal>

      <Modal
        isOpen={Boolean(companyToDelete)}
        onClose={() => setCompanyToDelete(null)}
        title={deletingId ? 'Deleting company...' : 'Delete company?'}
        dialogClassName="delete-modal"
        closeOnBackdrop={!deletingId}
        closeOnEscape={!deletingId}
      >
        {companyToDelete && (
          <>
            <p>
              {deletingId
                ? `Deleting ${companyToDelete.Name}.`
                : `Are you sure you want to delete ${companyToDelete.Name}?`}
            </p>
            {deleteError && (
              <p className="delete-modal-error" role="alert">
                Delete failed: {deleteError}
              </p>
            )}
            <div className="delete-modal-actions">
              <button
                type="button"
                onClick={() => setCompanyToDelete(null)}
                disabled={Boolean(deletingId)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="delete-confirm-button"
                onClick={handleDelete}
                disabled={Boolean(deletingId)}
              >
                {deletingId ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </>
        )}
      </Modal>
    </main>
  );
}
