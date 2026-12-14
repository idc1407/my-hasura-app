import React, { useState } from 'react';
import { gql } from '@apollo/client';
import { useQuery, useMutation } from '@apollo/client/react';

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

export default function App() {
  const [companyName, setCompanyName] = useState('');

  // Load data on page load
  const { loading, error, data } = useQuery(GET_COMPANIES);

  // Add a new company and refresh the list
  const [addCompany, { loading: adding }] = useMutation(ADD_COMPANY, {
    refetchQueries: [{ query: GET_COMPANIES }],
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!companyName.trim()) return;
    await addCompany({ variables: { Name: companyName } });
    setCompanyName('');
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

      {data?.Comapny?.length === 0 ? (
        <p>No companies found yet. Add one above!</p>
      ) : (
        <ul>
          {data?.Comapny?.map((item) => (
            <li key={item.id}>
              <strong>{item.Name}</strong> (ID: {item.id})
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
