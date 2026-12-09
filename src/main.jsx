import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { AuthProvider, CartProvider } from './lib/index.js';
import { startMarketLive } from './lib/live.jsx';
import './styles/admin.css';
import './styles/base.css';
import './styles/marketplace.css';
import './styles/creator.css';

// One shared realtime stream for the entire storefront (SSE + RTDB mirror).
startMarketLive();

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AuthProvider>
      <CartProvider>
        <App />
      </CartProvider>
    </AuthProvider>
  </React.StrictMode>
);
