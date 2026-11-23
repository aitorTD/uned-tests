import { mount } from 'svelte';
import App from './app.svelte';
import './estilos.css';

export default mount(App, { target: document.getElementById('app') });
