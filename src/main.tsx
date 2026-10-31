import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

// フォントは同梱し、実行時に外部通信しない（SPEC 2 章）
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/noto-sans-jp/400.css';
import '@fontsource/noto-sans-jp/500.css';
import '@fontsource/noto-sans-jp/600.css';
import '@fontsource/noto-sans-jp/700.css';

import './styles/tokens.css';
import './styles/glass.css';
import './styles/motion.css';
import './styles/background.css';

import { App } from './App';

const root = document.getElementById('root');
if (!root) throw new Error('#root が見つかりません');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
