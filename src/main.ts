import './ui/style.css';
import { mount } from 'svelte';
import App from './ui/App.svelte';
const target = document.getElementById('app')!;
target.replaceChildren();
mount(App, { target });
