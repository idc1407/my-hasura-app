import React from 'react';
import { gql } from '@apollo/client';
import { useQuery } from '@apollo/client/react';

const TEST_CONNECTION = gql`
  query TestConnection {
    __typename
  }
`;

export default function App() {
  const { loading, error, data } = useQuery(TEST_CONNECTION);

  return (
    <div style={{ padding: '2rem', fontFamily: 'sans-serif' }}>
      <h1>My First Hasura + React App</h1>

      {loading && <p>Connecting to Hasura...</p>}
      
      {error && (
        <p style={{ color: 'red' }}>
          Connection failed: {error.message}
        </p>
      )}

      {data && (
        <p style={{ color: 'green', fontWeight: 'bold' }}>
          Success! Connected to Hasura (Root type: {data.__typename})
        </p>
      )}
    </div>
  );
}
