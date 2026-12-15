import React, { useState } from 'react';
import { gql } from '@apollo/client';
import { useQuery, useMutation } from '@apollo/client/react';
import './App.css';

// 1. Fetch rows from your Comapny table
const GET_COMPANIES = gql`
  query MyQuery {
    Comapny {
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
  const [deletingId, setDeletingId] = useState(null);
  const [deleteError, setDeleteError] = useState('');

  // Load data on page load
  const { loading, error, data } = useQuery(GET_COMPANIES);

  // Add a new company and refresh the list
  const [addCompany, { loading: adding }] = useMutation(ADD_COMPANY, {
    refetchQueries: [{ query: GET_COMPANIES }],
  });

  const [deleteCompany] = useMutation(DELETE_COMPANY, {
    refetchQueries: [{ query: GET_COMPANIES }],
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!companyName.trim()) return;
    await addCompany({ variables: { Name: companyName } });
    setCompanyName('');
  };

  const handleDelete = async () => {
    if (!companyToDelete) return;
    setDeleteError('');
    setDeletingId(companyToDelete.id);
    try {
      await deleteCompany({ variables: { id: companyToDelete.id } });
      setCompanyToDelete(null);
    } catch (error) {
      setDeleteError(error.message);
    } finally {
      setDeletingId(null);
    }
  };

  if (loading) return <p style={{ padding: '2rem' }}>Loading companies...</p>;
  if (error) return <p style={{ padding: '2rem', color: 'red' }}>Error: {error.message}</p>;

  return (
    <div style={{ padding: '2rem', fontFamily: 'sans-serif' }}>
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

      {deleteError && (
        <p style={{ color: 'red' }}>Delete failed: {deleteError}</p>
      )}

      {data?.Comapny?.length === 0 ? (
        <p>No companies found yet. Add one above!</p>
      ) : (
        <ul>
          {data?.Comapny?.map((item) => (
            <li key={item.id}>
              <strong title={`ID: ${item.id}`}>{item.Name}</strong>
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

      {companyToDelete && (
        <div className="modal-backdrop">
          <section
            className="delete-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-modal-title"
            aria-describedby="delete-modal-description"
          >
            <h2 id="delete-modal-title">
              {deletingId ? 'Deleting company...' : 'Delete company?'}
            </h2>
            <p id="delete-modal-description">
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
          </section>
        </div>
      )}
    </div>
  );
}
