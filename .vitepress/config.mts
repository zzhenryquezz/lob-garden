import { defineConfig } from 'vitepress'
import { generateSidebar } from './sidebar.mts'
import env from '../env'
import path from 'node:path'
import fs from 'node:fs'
import taskLists from 'markdown-it-task-lists'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)

// https://vitepress.dev/reference/site-config
export default defineConfig({
    title: "Lord of bytes",
    description: "lord of bytes digital garden",
    lang: "en-US",
    srcDir: env.WORKSPACE_DIRECTORY,
    themeConfig: {
        siteTitle: "Lord of bytes",
        sidebar: generateSidebar(),
    },
    markdown: {
        theme: {
            light: "catppuccin-latte",
            dark: "catppuccin-mocha"
        },
        config: (md) => {
            md.use(taskLists, { enabled: true, label: true })
        }
    },
    vite: {
        resolve: {
            alias: {
                'vue/server-renderer': require.resolve('vue/server-renderer'),
                vue: require.resolve('vue')
            }
        }
    },
    transformPageData(pageData) {
        const basename = path.basename(pageData.relativePath, path.extname(pageData.relativePath))

        pageData.title = pageData.title || basename
        pageData.frontmatter.title = pageData.frontmatter.title || pageData.title

        if (pageData.frontmatter.next === undefined) {
            pageData.frontmatter.next = false
        }

        if (pageData.frontmatter.prev === undefined) {
            pageData.frontmatter.prev = false
        }
    },
    async buildEnd() {
        const filename = path.resolve(import.meta.dirname, 'dist/CNAME')
        const content = env.DOMAIN

        await fs.promises.writeFile(filename, content)

    }
})
