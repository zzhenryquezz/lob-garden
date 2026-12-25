# Lob garden

[live](https://lord-of-bytes.com)

This project is a digital garden built with VitePress. It serves as a personal knowledge base and a place to share ideas, notes, and insights.

## How it works

Basically you just need to set up the environment variable `WORKSPACE_DIRECTORY` in `.env` file

Then this will server all files in the workspace directory as markdown files, and you can edit them directly in the workspace directory.

## Deploy

The deploy is made via a script `bin/release.ts` which will copy the `dist` directory to the `gh-pages` branch and commit it.

Then just push the `gh-pages` branch to the remote repository.

After configuring github pages to serve from the `gh-pages` branch, the site will be available then.



