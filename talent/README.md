# talent.dinmaaniugbo.com

A copy of design.dinmaaniugbo.com, served by the Cloudflare Worker `talent-portfolio`.

- `site/`: the pages, styles, scripts, images and videos.
- `src/index.js`: the Worker. It reads each file from the `SITE` KV namespace.
- `wrangler.toml`: Worker settings and the custom domain.

To publish a change:

1. Edit files in `site/`.
2. Run `./upload.sh` to upload them.
3. Run `npx wrangler deploy` only if you changed `src/` or `wrangler.toml`.
