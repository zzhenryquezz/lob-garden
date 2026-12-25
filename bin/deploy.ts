import { program } from 'commander'
import { basePath, runGit } from './lib/utils.ts'
import { release } from './lib/release.ts'

program
    .description('release the site to the gh-pages branch')
    .option('--skip-release', 'Skip the release step')
    .action(async (options) => {
        if (!options.skipRelease) {
            await release()
        }

        await runGit('push origin gh-pages', { cwd: basePath() })
    })

program.parse()
