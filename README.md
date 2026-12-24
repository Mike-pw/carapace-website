# carapace-website

The website at [carapace-cms.com](https://carapace-cms.com). Built with [Carapace](https://github.com/Mike-pw/carapace-cms), from Markdoc in git.

It is an ordinary Carapace site. It installs `@carapace-cms/astro` from npm, the same as any other site, and has no special access to the framework.

## Work on it

Node 24.

```sh
npm ci
npm run dev      # the site at localhost:4321
npm run check    # what CI runs: the content, then a build and the built pages
npm run format   # put a page in canonical form
```

Pages are the `.mdoc` files in `content/`. The layout is `src/layouts/Page.astro` and the look is `src/styles/custom.css`.

`content/docs/blocks.mdoc` and `content/demo/index.mdoc` are written by a script from the block registry of the installed package. After moving to a new Carapace version, run `npm run blocks`.

## Brand

The logo, favicon, avatars and share image are in `brand/`, with notes on where each file goes. The site serves its own copies from `public/`, and nothing in `brand/` is built into the site.

## Deploy

A merge into `main` deploys. Cloudflare builds this repo (`npm run build`, then `npx wrangler deploy`) into the Worker `carapace-website`. A pull request gets a preview address.

To check the live site from the outside after a deploy:

```sh
node scripts/verify-deploy.mjs https://carapace-cms.com --live
```

## License

MIT, the same as Carapace.
