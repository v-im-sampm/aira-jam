# Jam

Back up, compare and restore patterns on the Roland T-8, J-6, S-1 and P-6, one unit at a time, and edit and play T-8 patterns. It runs entirely in the browser and sends nothing anywhere.

Not made or endorsed by Roland. Product names are used only to say what it works with.

![The T-8 editor design](design/screens/EditorT8.png)

## Use it

Download **Jam** from the latest run on the Actions tab, or build it, and open the HTML file in Chrome or Edge on a computer. Other browsers can look through backups, but files have to be copied by hand.

## Build it

    npm ci
    npm run dev      # while working on it
    npm run build    # makes dist/index.html, one file to open or host

Node 22.18 or later. The `index.html` in this folder is source code and doesn't run on its own.

## Docs

Start with [STATUS](docs/STATUS.md), then [ARCHITECTURE](docs/ARCHITECTURE.md), [FILE-FORMATS](docs/FILE-FORMATS.md), [HARDWARE](docs/HARDWARE.md), [DESIGN](docs/DESIGN.md), [DECISIONS](docs/DECISIONS.md) and the [ROADMAP](docs/ROADMAP.md). Coding agents start at [AGENTS.md](AGENTS.md).

MIT licence. See [third-party notices](THIRD_PARTY_NOTICES.md).
