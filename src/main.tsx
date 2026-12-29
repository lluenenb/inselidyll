import './ui/size';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/fredoka/standard.css';
import '@fontsource-variable/nunito/index.css';
import './styles.css';
import { App } from './ui/App';

createRoot(document.getElementById('root')!).render(<App />);
