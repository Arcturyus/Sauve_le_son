import {defineConfig} from 'vite'
const allowedHosts = ['a0765c6d94a081918064ae45bb0e9811--3000--preview.chatgpt.site']
export default defineConfig({base:process.env.VITE_BASE || '/',server:{allowedHosts},preview:{allowedHosts}})
