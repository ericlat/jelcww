# JEL Custom Woodworks

The marketing site of a custom furniture and cabinetry shop in Nashville, TN:
a homepage (hero, three gallery cards, about, contact form) and one page per
gallery. Plain HTML, CSS and JavaScript, with no framework and no build step,
plus one Azure Function.

- `index.html`: the homepage, with its SEO tags and JSON-LD
- `cabinetry-furniture/`, `outdoor/`, `art-commissions/`: one `index.html` per
  gallery. They repeat the homepage's nav, mobile menu and footer, so change
  those on all four pages. They use root-absolute paths (`/css/...`).
- `css/style.css`: every style. There are no design tokens; reuse its values.
- `js/nav.js`: mobile menu and smooth scrolling. `js/form.js`: contact form.
  `js/lightbox.js`: the gallery pages' photo viewer (a `<dialog>`).
- `api/`: the Azure Function behind `POST /api/contact`. `src/contact.js`
  validates the fields, verifies the Cloudflare Turnstile token (invisible for
  most visitors) and sends the email through Resend. `src/functions/contact.js` only registers it.
- `assets/images/`: photos and logos. Azure serves from Linux, so paths are case
  sensitive (`.PNG` isn't `.png`).
- `robots.txt`: allows all crawlers and points them to the sitemap.
- `sitemap.xml`: lists every public page by its canonical URL, so add a new
  page there too.
- `staticwebapp.config.json`: Azure Static Web Apps routing. Azure uploads the
  whole repo root; this file returns 404 for what isn't part of the site. It
  also sets the site's security headers (`globalHeaders`); there is deliberately
  no Content-Security-Policy or HSTS yet.

**Every push to `main` deploys the live site**
(`.github/workflows/azure-static-web-apps-*.yml`). Pull requests get a preview
deployment.

## Setup

A fresh checkout needs no install step and no env files. Run `npm ci` in `api/`
only to run the function in the Azure Functions host.

The contact API reads these app settings in Azure (Static Web App →
Environment variables). Never commit their values:

- `TURNSTILE_SECRET_KEY`: pairs with the public `data-sitekey` in `index.html`
- `RESEND_API_KEY`
- `CONTACT_FROM_EMAIL`: a sender Resend accepts for the account
- `CONTACT_TO_EMAIL`: the inbox that receives messages

## Dev server

```bash
python3 -m http.server <port> --bind 127.0.0.1
```

It serves static files only: submitting the contact form locally fails.

Stop only the server on your own port. On Windows (Git Bash):

```bash
netstat -ano | grep LISTENING | grep ":<port> " | awk '{print $NF}' | sort -u | xargs -r -n1 taskkill //F //PID
```

On macOS or Linux: `lsof -tiTCP:<port> -sTCP:LISTEN | xargs kill`.

## Validation

`bash factory/checks.sh` checks JavaScript syntax, that every local file, anchor
and id the pages reference exists with the right case, image `alt` attributes,
JSON and CSS structure, and runs the contact API's tests (`api/test/`).

## Software factory

`/factory run` builds every open GitHub issue labeled `factory` through
intake → spec → build → gate → review → approve, one PR per issue. A person
merges every PR. State is in `factory/jobs/` (gitignored); `factory/bin/job` is
its only writer. Checks: `factory/checks.sh`. Dashboard:
`cd factory && python3 -m http.server`, then open
http://localhost:8000/dashboard.html.

Each job works in its own git worktree, a full checkout of the repo at
`.worktrees/<job-id>` (gitignored). A tool run from the repo root that doesn't
read `.gitignore` sees those copies too; exclude `.worktrees/` in its config.
