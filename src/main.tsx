import { createRoot } from 'react-dom/client';
import 'katex/dist/katex.min.css';
import App from './App.tsx';
import './index.css';
import './styles/edition.css';
import './styles/inquiry.css';
import './chapters/light-inquiry.css';
import './styles/field.css';
import './styles/frontispieces.css';
import './styles/journey.css';
import './styles/methods.css';
import './styles/chapterMap.css';

createRoot(document.getElementById('root')!).render(<App />);
