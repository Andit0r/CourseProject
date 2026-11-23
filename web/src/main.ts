import { mount } from 'svelte'
import './app.css'
import App from './App.svelte'
import { initAppearance } from './lib/theme.svelte'

// Тема — до монтирования: страница сразу рисуется в нужных цветах.
initAppearance()

const app = mount(App, {
  target: document.getElementById('app')!,
})

export default app
