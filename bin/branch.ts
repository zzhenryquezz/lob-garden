import { execFile as execFileCallback } from 'node:child_process'
import { cp, mkdir, mkdtemp, rm } from 'node:fs/promises'
import fs from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { promisify } from 'node:util'
import pkg from '../package.json' with { type: 'json' }
import { program } from 'commander'

const execFile = promisify(execFileCallback)

interface State {
    branchName: string
    branchWorktree: string
    repositoryRoot: string
    temporaryDirectory: string
    workingDirectory: string
    artifactsDirectory: string
    vitepressOutputPath: string

    commitMessage: string
    branchWorktreeCreated: boolean
}

interface ReleaseOptions {
    state: State
    message?: string
}

async function tryCatch<T>(action: () => Promise<T>): Promise<[Error | null, T | null]> {
    try {
        return [null, await action()]
    } catch (error) {
        return [
            error instanceof Error ? error : new Error(String(error)),
            null,
        ]
    }
}

async function operation<T>(label: string, action: () => Promise<T>): Promise<T> {
    console.info(`[runner] ${label}`)

    const [error, result] = await tryCatch(action)

    if (error) {
        throw new Error(`${label} failed.`, { cause: error })
    }

    return result as T
}

async function run(command: string, args: string[], cwd: string) {
    return operation(`Running ${command} ${args.join(' ')} in ${cwd}`, () => execFile(command, args, {
        cwd,
        env: {
            ...process.env,
            INIT_CWD: cwd,
        },
    }))
}

async function exists(path: string) {
    return fs.promises.stat(path)
        .then(() => true)
        .catch(() => false)
}

async function createState(message?: string): Promise<State> {
    const repositoryRoot = resolve(import.meta.dirname, '..')
    const branchName = 'gh-pages'
    const vitepressOutputPath = resolve(import.meta.dirname, '../.vitepress', 'dist')
    const temporaryDirectory = await mkdtemp(join(tmpdir(), `${basename(repositoryRoot)}-${branchName}-`))

    const commitMessage = message || await createCommitMessage(repositoryRoot)

    return {
        branchName,
        branchWorktree: join(temporaryDirectory, 'branch'),
        repositoryRoot,
        temporaryDirectory,
        workingDirectory: join(temporaryDirectory, 'repository'),
        artifactsDirectory: join(temporaryDirectory, 'artifacts'),
        vitepressOutputPath,

        branchWorktreeCreated: false,
        commitMessage,
    }
}


async function prepareBranch(state: State) {
    await run('git', ['worktree', 'add', '--detach', state.branchWorktree], state.repositoryRoot)

    state.branchWorktreeCreated = true

    const branchExists = Boolean(
        (await run('git', ['branch', '--list', state.branchName], state.repositoryRoot)).stdout.trim(),
    )

    await run(
        'git',
        ['switch', branchExists ? state.branchName : '--orphan', ...(branchExists ? [] : [state.branchName])],
        state.branchWorktree,
    )

    const existingFiles = (await run('git', ['ls-files'], state.branchWorktree)).stdout.trim()

    if (existingFiles) {
        await run('git', ['rm', '-rf', '.'], state.branchWorktree)
    }
}

async function copySiteToBranch(state: State) {
    await operation('Copying build artifacts to the branch', () => cp(
        join(state.artifactsDirectory, 'dist'),
        state.branchWorktree,
        { recursive: true },
    ))
}

async function commitBranch(state: State, message?: string) {
    await run('git', ['add', '-f', '.'], state.branchWorktree)
    await run('git', ['commit', '--allow-empty', '-m', state.commitMessage], state.branchWorktree)
}

async function createCommitMessage(repositoryDirectory: string) {
    const version = pkg.version || 'unknown'

    const shortHash = (await run(
        'git',
        ['rev-parse', '--short', 'HEAD'],
        repositoryDirectory,
    )).stdout.trim().slice(0, 7)

    return `${version}-${shortHash}`
}

async function cleanup(state: State) {
    if (state.branchWorktreeCreated) {
        await run('git', ['worktree', 'remove', '--force', state.branchWorktree], state.repositoryRoot)
    }

    await operation('Removing temporary files', () => rm(state.temporaryDirectory, {
        recursive: true,
        force: true,
    }))
}

async function createRelease(options: ReleaseOptions) {
    const {
        state,
        message,
    } = options

    await operation('Copying repository to a temporary directory', () => cp(
        state.repositoryRoot,
        state.workingDirectory,
        {
            recursive: true,
            filter: (source) => !['node_modules', 'dist'].includes(basename(source)),
        },
    ))

    await mkdir(state.artifactsDirectory)
    await run('npm', ['i'], state.workingDirectory)
    await run('npm', ['run', 'build'], state.workingDirectory)

    const builtSite = join(state.workingDirectory, state.vitepressOutputPath)

    if (!await exists(builtSite)) {
        throw new Error(`Build completed without creating ${state.vitepressOutputPath}.`)
    }

    await operation('Saving build artifacts', () => cp(
        builtSite,
        join(state.artifactsDirectory, 'dist'),
        { recursive: true },
    ))

    await prepareBranch(state)
    await copySiteToBranch(state)
    await commitBranch(state, message)
}

async function release(message?: string) {
    const state = await createState()

    const [error] = await tryCatch(() => createRelease({
        state,
        message,
    }))

    const [cleanupError] = await tryCatch(() => cleanup(state))

    if (error && cleanupError) {
        throw new AggregateError([error, cleanupError], 'Release failed and temporary files could not be removed.')
    }

    if (error || cleanupError) {
        throw error || cleanupError
    }
}

program
    .description('Build and commit VitePress artifacts to the local gh-pages branch.')
    .option('-m, --message <message>', 'Commit message for the gh-pages branch')
    .action((options) => release(options.message))

program.parse()
