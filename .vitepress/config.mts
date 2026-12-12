import { defineConfig } from 'vitepress'
import { generateSidebar } from './sidebar.mts'

const directory = process.env.FILES_DIR

// https://vitepress.dev/reference/site-config
export default defineConfig({
    title: "Lord of bytes",
    description: "lord of bytes digital garden",
    srcDir: directory,
    themeConfig: {
        sidebar: generateSidebar()
    },
    markdown: {
        theme: {
            light: "catppuccin-latte",
            dark: "catppuccin-mocha"
        }
    }
})
