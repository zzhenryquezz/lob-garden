import fs from 'node:fs'
import path from 'node:path'
import type { DefaultTheme } from 'vitepress'

const directory = process.env.FILES_DIR
const docsDir = directory

const exclude = [
    "node_modules",
    "attachments",
]

function isEmptyDir(dir: string): boolean {
    const fullPath = path.join(docsDir, dir)

    let files = fs.readdirSync(fullPath, { withFileTypes: true })

    files = files.filter((file) => !exclude.some((excluded) => file.name.startsWith(excluded)))

    files = files.filter((file) => !file.name.startsWith('.'))

    return files.length === 0
}

export function generateSidebar(
    dir = '',
): DefaultTheme.SidebarItem[] {
    const fullPath = path.join(docsDir, dir)

    let files = fs.readdirSync(fullPath, { withFileTypes: true })

    files = files.filter((file) => !exclude.includes(file.name))

    files = files.filter((file) => !file.name.startsWith('.'))

    // sort by name, directories first
    files.sort((a, b) => {
        if (a.isDirectory() && !b.isDirectory()) {
            return 1
        }

        if (!a.isDirectory() && b.isDirectory()) {
            return -1
        }

        return a.name.localeCompare(b.name)
    })

    let items = [] as DefaultTheme.SidebarItem[]

    for (const file of files) {
        const relativePath = path.join(dir, file.name)

        if (file.isDirectory() && !isEmptyDir(relativePath)) {
            items.push({
                text: file.name,
                collapsed: false,
                items: generateSidebar(relativePath),
            })

            continue
        }

        if (file.name.endsWith('.md')) {
            const slug = relativePath
                .replace(/\.md$/, '')
                .replace(/\\/g, '/')

            let text = path.basename(slug, '.md')

            if (slug === 'index') {
                continue
            }

            items.push({
                text: text,
                link: `/${slug === 'index' ? '' : slug}`,
            })

            continue
        }
    }

    // items.sort((a, b) => a.text.localeCompare(b.text))

    return items
}
