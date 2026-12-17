# Design: startup site and portfolio (approved 2026-12-17)

**Why:** a startup that helps people run their own cloud server, sold as contract work, and a
portfolio that shows employers SRE, DevOps, platform, AI and security ability.

| Address | Content |
|---|---|
| `blacklotus89898.ca` | Startup, working name "Lotus Home Cloud" |
| `portfolio.blacklotus89898.ca` | Portfolio |
| `blacklotus89898.ca/portfolio` | Redirect to the portfolio |

**Approaches**

1. Plain static pages on Cloudflare, two sites in one repo. **Chosen:** nothing to update or break.
2. A site framework: more moving parts for two pages.
3. Hosting on the homelab: needs an open port at home and goes down with it.

**Rules**

- Only facts from the repos, the resume or the owner. No invented customers, prices or reviews.
- No promise of backups or uptime. No private addresses of the homelab.
- No scripts, trackers or outside requests; fonts are served from the site.
- Contact through `hello@blacklotus89898.ca` (Cloudflare Email Routing). English first.
- Nothing is published before the owner has seen the preview.

Run `python check.py` before every publish.
