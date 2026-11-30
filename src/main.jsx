import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './settings/fonts.js';
import './index.css';
import App from './App.jsx';
import { applySettingsToDocument, loadSettings } from './settings/settingsStorage.js';

// Apply saved theme, accent, and font variables synchronously before initial React mount
applySettingsToDocument(loadSettings());

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>
);
