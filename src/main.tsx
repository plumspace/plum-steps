import { createRoot } from 'react-dom/client';
import App from './App.tsx';

import { typography } from './typography.ts';

const type = document.createElement('style');
type.textContent = typography(true);
document.head.append(type);
createRoot(document.getElementById('root')!).render(<App />);
