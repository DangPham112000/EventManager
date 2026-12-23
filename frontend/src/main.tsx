import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { ApolloProvider } from '@apollo/client/react';
import { store } from './store';
import { apolloClient } from './lib/apolloClient';
import { lockPageBounce } from './lib/lockPageBounce';
import App from './App';
import './index.css';

// Set by iOS only, in the app opened from the Home Screen. index.css needs it to fill the screen.
if ((navigator as Navigator & { standalone?: boolean }).standalone) {
  document.documentElement.classList.add('home-screen-app');
}

lockPageBounce();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ApolloProvider client={apolloClient}>
      <Provider store={store}>
        <App />
      </Provider>
    </ApolloProvider>
  </StrictMode>,
);
