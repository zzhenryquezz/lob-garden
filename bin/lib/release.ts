import { cp, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import pkg from '../../package.json' with { type: 'json' }
import { operation, run, tryCatch, exists, basePath } from './utils.ts'

interface State {
    branchName: string
    branchWorktree: string
    distDirectory: string
    repositoryRoot: string
    temporaryDirectory: string
    commitMessage: string
    branchWorktreeCreated: boolean
}

async function createState(message?: string): Promise<State> {
    const repositoryRoot = basePath()
    const distDirectory = join(repositoryRoot, '.vitepress', 'dist')

    if (!await exists(distDirectory)) {
        throw new Error(`Could not find VitePress dist directory: ${distDirectory}`)
    }

    const branchName = 'gh-pages'
    const temporaryDirectory = await mkdtemp(join(tmpdir(), `${basename(repositoryRoot)}-${branchName}-`))
    const commitMessage = message || await createCommitMessage(repositoryRoot)

    return {
        branchName,
        branchWorktree: join(temporaryDirectory, 'branch'),
        distDirectory,
        repositoryRoot,
        temporaryDirectory,
        commitMessage,
        branchWorktreeCreated: false,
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
    await operation('Copying dist artifacts to the branch', () => cp(
        state.distDirectory,
        state.branchWorktree,
        { recursive: true },
    ))
}

async function createCommitMessage(repositoryDirectory: string) {
    const version = pkg.version || 'unknown'
    const shortHash = (await run(
        'git',
        ['rev-parse', '--short', 'HEAD'],
        repositoryDirectory,
    )).stdout.trim().slice(0, 7)

    return `v${version}-${shortHash}`
}

async function commitBranch(state: State) {
    await run('git', ['add', '-f', '.'], state.branchWorktree)
    await run('git', ['commit', '--allow-empty', '-m', state.commitMessage], state.branchWorktree)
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

async function createRelease(state: State) {
    await prepareBranch(state)
    await copySiteToBranch(state)
    await commitBranch(state)
}

interface ReleaseOptions {
    message?: string
}

export async function release(options: ReleaseOptions = {}) {
    const state = await createState(options?.message)

    const [error] = await tryCatch(() => createRelease(state))
    const [cleanupError] = await tryCatch(() => cleanup(state))

    if (error && cleanupError) {
        throw new AggregateError([error, cleanupError], 'Release failed and temporary files could not be removed.')
    }

    if (error || cleanupError) {
        throw error || cleanupError
    }
}
