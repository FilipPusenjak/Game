import { createRoot } from 'react-dom/client';
import { App } from './App';
import { SafetyNet } from './SafetyNet';
import './style.css';

createRoot(document.getElementById('root')!).render(<SafetyNet><App /></SafetyNet>);
