import { program } from 'commander'
import { release } from './lib/release.ts'

program
    .description('Publish an existing VitePress dist directory to the local gh-pages branch.')
    .option('-m, --message <message>', 'Commit message for the gh-pages branch')
    .action(release)
    .parse()
