import { mount } from 'svelte';
import '@xterm/xterm/css/xterm.css';
import './stile.css';
import App from './App.svelte';

// Il terminale misura le celle appena nasce: i caratteri devono esserci già. Se non arrivano in tempo si parte lo stesso.
const caratteri = ['13px Inter', "13px 'JetBrains Mono'", "italic 13px 'JetBrains Mono'"].map((c) => document.fonts.load(c));
void Promise.race([Promise.allSettled(caratteri), new Promise((r) => setTimeout(r, 1500))]).then(() => mount(App, { target: document.getElementById('app')! }));
