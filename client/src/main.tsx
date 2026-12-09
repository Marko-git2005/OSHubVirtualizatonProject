import React from 'react';
import { createRoot } from 'react-dom/client';
import TerminalApp from './TerminalApp';
import './styles.css';
import '@xterm/xterm/css/xterm.css';

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <TerminalApp />
  </React.StrictMode>,
);