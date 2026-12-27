import React from 'react';
import { createRoot } from 'react-dom/client';
import App from '../../App';
import './style.css';

(globalThis as typeof globalThis & { __OI_DEBUG_PREVIEW_ORIGIN__?: string }).__OI_DEBUG_PREVIEW_ORIGIN__ = window.location.origin;

createRoot(document.getElementById('root')!).render(<App />);
