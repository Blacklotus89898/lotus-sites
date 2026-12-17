# lotus-sites

Two static websites, hosted on Cloudflare (Workers static assets, free plan).

| Site | Folder | Config |
|---|---|---|
| https://blacklotus89898.ca | `sites/home` | `wrangler.home.jsonc` |
| https://portfolio.blacklotus89898.ca | `sites/portfolio` | `wrangler.portfolio.jsonc` |

No build step, no scripts, no trackers. The rules for the content are in [docs/design.md](docs/design.md).

## Publish

Needs Python, Node 22 or newer, and a Cloudflare login (`npx wrangler login`). A push to GitHub does not publish.

```bash
python check.py                                    # links, private details, inline code
npx wrangler deploy -c wrangler.home.jsonc
npx wrangler deploy -c wrangler.portfolio.jsonc
```

## Settings outside this repo

- Cloudflare: always HTTPS, TLS 1.2 or newer, email for `hello@` forwarded, email alerts about traffic floods and abuse reports.
- Monitoring: the Homelab repo checks both sites (`infrastructure/blackbox-exporter/vmprobe-public-sites.yaml`).
