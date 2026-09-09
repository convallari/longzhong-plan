import { createRoot } from 'react-dom/client';

import { App } from './app';
import './styles/tokens.css';
import './styles/layout.css';
import './styles/components.css';
import './styles/v3-theme.css';
import './styles/v3-responsive.css';
import './styles/growth-feedback.css';
import './styles/growth-ledger.css';
import './styles/home-cover.css';
import './styles/campaign-image-coverage.css';
import './styles/act-transition-cutscene.css';
import './styles/book-material-polish.css';

const root = document.getElementById('root');
if (root === null) throw new Error('Game web root element is missing');

createRoot(root).render(<App />);
