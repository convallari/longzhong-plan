import { createRoot } from 'react-dom/client';

import { App } from './app';
import './styles/tokens.css';
import './styles/layout.css';
import './styles/components.css';

const root = document.getElementById('root');
if (root === null) throw new Error('Game web root element is missing');

createRoot(root).render(<App />);
