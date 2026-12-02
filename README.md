# Chaseaway website MVP

A local website for reviewing Chaseaway's studio identity, capabilities, portfolio and inquiry journey. The source includes an Astro frontend, separate Sanity Studio and a Cloudflare Pages inquiry Function.

## Edit site copy and attachments

Open **Open-Website-CMS.cmd** for the page editor, or open the Case studies tab for an individual story. See [the editorial guide](docs/CMS_GUIDE.md) and [Hostinger setup](docs/HOSTINGER.md).

## Open on Windows

Extract the ZIP before opening it. Open `preview.html` to browse the multipage website offline. Keep the adjacent `offline/` folder with it so project pages and images load.

To add your own case study on Windows, install Node.js 22.18 or later, then double-click **Open-Case-Study-Editor.cmd**. The first launch installs the locked website dependencies and needs internet access. The browser opens the local editor. Keep the terminal open while editing. On any platform with dependencies installed, `npm run cms:local` opens the same editor.

With Node.js 22.18 or later and npm available, open PowerShell in the folder containing this README. Run:

```powershell
npm.cmd ci
Copy-Item .env.example .env
npm.cmd run dev
```

Copy the environment template once when starting a new local configuration. Visit the local URL printed by Astro, normally `http://127.0.0.1:4321`. Development shows labeled sample work when no Sanity dataset is configured. Both application lockfiles are included.

## Connect Sanity Studio for shared editing

Install Studio's dependencies separately. Copy `studio/.env.example` to `studio/.env` and enter the project and dataset identifiers for an approved Sanity environment. Then start Studio from this folder.

```powershell
npm.cmd --prefix studio ci
npm.cmd run studio:dev
```

Use the Studio URL shown by the CLI and sign in with a Sanity account authorized for the chosen project. Set the website's `SANITY_PROJECT_ID` and `SANITY_DATASET` to that environment to render approved records. Only a private dataset needs a server-side read credential. Restart the website after editing environment variables.

## Build and test

```powershell
npm.cmd run check
npm.cmd test
npm.cmd run lint
npm.cmd run build
npm.cmd run preview
```

Use a second terminal for browser testing. Install the Chromium browser required by Playwright on first use, then run the suite.

```powershell
npx.cmd playwright install chromium
npm.cmd run test:e2e
npm.cmd --prefix studio run check
npm.cmd run studio:build
```

The static website build is in `dist/`. Astro preview serves that output. Cloudflare runs the production inquiry endpoint, which requires approved runtime bindings and delivery credentials. Check the QA report for the checks actually executed on this copy and any remaining release requirements.

## Project guides

- [Design and reference decisions](DESIGN.md)
- [Architecture and content lifecycle](docs/ARCHITECTURE.md)
- [Case-study editor guide](docs/CMS_GUIDE.md)
- [Hosting setup, costs, rebuilds and rollback](docs/DEPLOYMENT.md)
- [QA results](docs/QA_REPORT.md)

