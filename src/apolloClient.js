import { ApolloClient, InMemoryCache, HttpLink, ApolloLink } from '@apollo/client';
import { SetContextLink } from '@apollo/client/link/context';

const httpLink = new HttpLink({
  uri: 'https://lrdlrrlwyepnzwemtjfq.hasura.ap-south-1.nhost.run/v1/graphql',
  // Disables the default 'extensions' payload that triggers Hasura's PersistedQuery error
  includeExtensions: false,
});

const authLink = new SetContextLink((prevContext) => {
  const adminSecret = import.meta.env.VITE_HASURA_ADMIN_SECRET;

  return {
    headers: {
      ...prevContext.headers,
      ...(adminSecret ? { 'x-hasura-admin-secret': adminSecret } : {}),
    },
  };
});

const client = new ApolloClient({
  link: ApolloLink.from([authLink, httpLink]),
  cache: new InMemoryCache(),
});

export default client;
