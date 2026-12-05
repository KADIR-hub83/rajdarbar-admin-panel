import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import App from './App';
import { AuthProvider } from './auth';
import { ToastProvider } from './ui';
import './styles.css';

const saved = localStorage.getItem('admin.theme');
if (saved === 'dark' || saved === 'light') document.documentElement.dataset.theme = saved;

createRoot(document.getElementById('root')!).render(
  <StrictMode><HashRouter><ToastProvider><AuthProvider><App /></AuthProvider></ToastProvider></HashRouter></StrictMode>,
);
