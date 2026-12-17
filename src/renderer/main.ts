import { mount } from 'svelte';
import '@xterm/xterm/css/xterm.css';
import './stile.css';
import App from './App.svelte';

mount(App, { target: document.getElementById('app')! });
