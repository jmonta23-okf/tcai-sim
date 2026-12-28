import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* si el SW no es pot registrar, l'app continua funcionant en línia */
    });
  });
}

const root = document.getElementById('root');
if (!root) throw new Error('No s’ha trobat el contenidor #root');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>
);
