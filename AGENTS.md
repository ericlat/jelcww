# JEL Custom Woodworks

The one-page marketing site of a custom furniture and cabinetry shop in
Nashville, TN: hero, about and gallery, contact form. Plain HTML, CSS and
JavaScript, with no framework and no build step.

- `index.html`: the page, with its SEO tags and JSON-LD
- `css/style.css`: every style. There are no design tokens; reuse its values.
- `js/nav.js`: mobile menu and smooth scrolling. `js/form.js`: contact form.
- `assets/images/`: photos and logos. Azure serves from Linux, so paths are case
  sensitive (`.PNG` isn't `.png`).
- `staticwebapp.config.json`: Azure Static Web Apps routing. Azure uploads the
  whole repo root; this file returns 404 for what isn't part of the site.

**Every push to `main` deploys the live site**
(`.github/workflows/azure-static-web-apps-*.yml`). Pull requests get a preview
deployment.

## Setup

A fresh checkout needs no install step and no env files.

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
JSON and CSS structure. `send.php` isn't checked: the project has no PHP.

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
