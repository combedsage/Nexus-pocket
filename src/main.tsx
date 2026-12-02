import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { registerServiceWorker } from './lib/pwa';

ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>);

registerServiceWorker(() => {
  // Nieuwe app-versie klaar: activeer en herlaad bij de volgende keer zichtbaar worden
  navigator.serviceWorker.getRegistration().then((r) => r?.waiting?.postMessage('skip-waiting'));
});
