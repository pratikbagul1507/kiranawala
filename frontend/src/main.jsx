import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { CartProvider } from './context/CartContext.jsx';
import { DialogProvider } from './context/DialogContext.jsx';
import { CatalogProvider } from './context/CatalogContext.jsx';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <HelmetProvider><BrowserRouter><AuthProvider><CartProvider><DialogProvider><CatalogProvider><App /></CatalogProvider></DialogProvider></CartProvider></AuthProvider></BrowserRouter></HelmetProvider>
  </React.StrictMode>
);
