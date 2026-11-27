import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { JssProvider } from 'react-jss';
import './index.css';
import App from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <JssProvider>
      <App />
    </JssProvider>
  </StrictMode>
);
