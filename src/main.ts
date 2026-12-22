import './ui/style.css';
import { App } from './ui/app';

const app = new App();
if (import.meta.env.DEV || new URLSearchParams(location.search).has('debug')) Object.assign(window, { app });
void app.start();
