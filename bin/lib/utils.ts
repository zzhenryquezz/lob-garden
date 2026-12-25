import { execFile as execFileCallback } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { promisify } from 'node:util'

const execFile = promisify(execFileCallback)

export async function tryCatch<T>(action: () => Promise<T>): Promise<[Error | null, T | null]> {
    try {
        return [null, await action()]
    } catch (error) {
        return [
            error instanceof Error ? error : new Error(String(error)),
            null,
        ]
    }
}

export async function operation<T>(label: string, action: () => Promise<T>): Promise<T> {
    console.info(`[runner] ${label}`)

    const [error, result] = await tryCatch(action)

    if (error) {
        throw new Error(`${label} failed.`, { cause: error })
    }

    return result as T
}

export async function run(bin: string, command: string | string[], cwd: string) {
    const args = Array.isArray(command) ? command : command.split(' ')

    return operation(`Running ${bin} ${args.join(' ')} in ${cwd}`, () => execFile(bin, args, {
        cwd,
        env: {
            ...process.env,
            INIT_CWD: cwd,
        },
    }))
}

interface RunGitOptions {
    cwd?: string
}

export async function runGit(command: string | string[], options: RunGitOptions = {}) {
    const cwd = options.cwd || process.cwd()
    const args = Array.isArray(command) ? command : command.split(' ')

    return run('git', args, cwd)
}

export async function exists(path: string) {
    return fs.promises.stat(path)
        .then(() => true)
        .catch(() => false)
}

export function basePath(...args: string[]): string {
    return path.resolve(import.meta.dirname, '..', '..', ...args)
}
