import { createApp } from 'vue'
import { MathfieldElement } from 'mathlive'
import App from './App.vue'
import './tokens.css'
import './style.css'

MathfieldElement.fontsDirectory = '/fonts'
MathfieldElement.soundsDirectory = null
MathfieldElement.locale = 'pt-BR'
createApp(App).mount('#app')
