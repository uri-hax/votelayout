# VoteLayout: A Polling-Place Layout Designer

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.25364253.svg)](https://doi.org/10.5281/zenodo.25364253)

VoteLayout is a web-based tool for designing physical polling spaces. A live deployment is available at **https://votelayout.app**.

Election officials and poll workers can lay out a voting location on a tile grid: walls, entrances and exits, floor, voting equipment (booths, ballot scanners, tables, outlets) and staff/voter markers (check-in, supervisor, clerk, moderator, accessible voting booth). Voter-flow paths can be drawn on top of the layout, and designs can be annotated, saved, shared with other users or groups, and exported for printing. The repository contains the SvelteKit frontend, a Go REST API backed by SQLite, and deployment helpers.

## Features

Implemented:

- **Tile-based layout editor** on a grid with tiles organised into layers (Ground, Walls, Equipment, Markers, plus an Annotations overlay); layers can be toggled individually.
- **Editing tools**: draw, straight line, erase, move, enlarge (scale multi-tile items), fill floor, and text annotations.
- **Voter-flow paths**: several path building modes (click paths, anchor paths, freehand paths, and a "Google Slides"-style bendable path), with arrows and curve/box intersection handling.
- **Undo / redo and clear-canvas**.
- **Map metadata and notes**: name, description, precinct, election date, diagram scale, and a notes panel.
- **Templates / demo mode**: a template dropdown ("New Blank Design" plus templates served by the backend `/api/v0/demo/*` endpoints).
- **Export**: the layout (tiles + paths, cropped to content) is rendered with a legend in a new browser tab for saving/printing as PDF.
- **In-app help mode** describing each tool.
- **Accounts, groups and sharing**: registration and login (Argon2id password hashing, JWT sessions), public/private groups with join codes, per-map and per-group permissions (read / write / admin / owner).

## Repository structure

```
.
├── designer_polling_place/
│   ├── svelte-app/            # SvelteKit frontend (UI, canvas editor, server-side API calls)
│   │   ├── src/lib/features/  # editor tools: drawing, paths, move/enlarge/fill, undo/redo, ADA check, help
│   │   ├── src/lib/components/# UI components (tool modes, layers, export, notes, presets, sharing)
│   │   ├── src/lib/server/    # server-only helpers for auth and backend requests
│   │   ├── src/routes/        # pages: landing, auth (login/signup/logout/forgot-password), home, map editor, API proxy
│   │   └── static/            # tileset images, equipment icons, logos, CSS
│   └── production_build/      # systemd unit + setup script used to run the built frontend as a service
├── designer_polling_place_backend/
│   ├── cmd/api/               # REST API server (Echo), listens on :8080 by default, routes under /api/v0
│   ├── cmd/migrate/           # GORM auto-migration for the SQLite schema
│   ├── internal/handlers/     # auth, groups, maps, group/map/user permissions
│   ├── internal/models/       # users, groups, maps, permissions, interaction events
│   ├── internal/auth/, internal/db/
│   ├── example_download_db.py # example client for the admin database-download endpoint (credentials via env vars)
│   ├── .env.example           # template for the backend's .env (variable names, placeholder values)
│   └── README.md              # full API endpoint reference
└── LICENSE
```

## Running locally

### Backend

```bash
cd designer_polling_place_backend
cp .env.example .env     # then set JWT_SECRET, e.g. to the output of: openssl rand -hex 32
go run ./cmd/migrate     # creates/updates dev.sqlite in the current directory
go run ./cmd/api         # serves http://localhost:8080/api/v0
```

`cmd/api` reads a `.env` file from the working directory at startup and exits if it is missing. Variables:

- `JWT_SECRET` (required): secret used to sign session tokens. The API refuses to start if it is empty or still the `.env.example` placeholder. Never commit it.

The SQLite database (`*.sqlite`) and `.env` are git-ignored. See `designer_polling_place_backend/README.md` for the endpoint reference.

### Frontend

```bash
cd designer_polling_place/svelte-app
npm install
npm run dev              # Vite dev server
```

The frontend's server code expects the backend at `http://localhost:8080/api/v0/` (hard-coded in `src/lib/server/auth.ts`). Login and signup form posts are accepted only from the origins listed in `src/lib/server/secure.ts` (the Vite dev server `http://localhost:5173` and the live site); add your own origin there when using `npm run preview` or deploying elsewhere. Other scripts: `npm run build`, `npm run preview`, `npm run check`, `npm run lint`, `npm run format`.

For production, `npm run build` produces a Node server (adapter-node) that is started with `node build`; the port is taken from the `PORT` environment variable. `designer_polling_place/production_build/` contains an example systemd unit for this.

## Citation

If you use VoteLayout in your research, please cite it. GitHub's "Cite this repository" button (from `CITATION.cff`) gives APA and BibTeX formats, or use:

```bibtex
@software{llana_votelayout_2026,
  author    = {Llana, Borano and Pawlukiewicz, Marcin Arkadiusz and Suhail, Yusra
               and Salaun, Emory and Ogden, Brandt and Bernardo Jr., Nicholas D.
               and Macht, Gretchen A. and Wallace, Shaun},
  title     = {VoteLayout: An Interactive Web Designer for 2D Physical Polling
               Place Layouts and Accessible Walking Paths},
  year      = {2026},
  publisher = {Zenodo},
  version   = {v1.0},
  doi       = {10.5281/zenodo.25364253},
  url       = {https://doi.org/10.5281/zenodo.25364253}
}
```

The software is archived on Zenodo: [https://doi.org/10.5281/zenodo.25364253](https://doi.org/10.5281/zenodo.25364253).

## License

This project is released under the Apache License 2.0; see [LICENSE](LICENSE).