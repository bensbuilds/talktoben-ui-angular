# TalkToBen Angular

Angular client for the TalkToBen HTTP API. It loads `GET /api/profile` and streams `POST /api/chat` in the browser. The live site at [talktoben.ai](https://talktoben.ai) is the Next.js client of the same API.

`/` is the full page. `/embed` is the chat-only route. The Under the Hood link to `/embed` keeps `for`, `backend=python`, and `theme` from the current page.

## Run locally

The dev server talks to the Go API on port 8080:

```bash
pnpm start
```

Open http://127.0.0.1:4200/. Create an overlay at http://127.0.0.1:4200/roles. The API must allow that origin in CORS. `?backend=python` calls a Python API on http://127.0.0.1:8081. Ctrl+Alt+D opens the developer panel (or `?devtools=1` once). From the panel you can switch the API twin or open the Next.js twin (`next dev` on port 3000, or `https://talktoben.ai` in production) while keeping the path and API choice.

`pnpm start:e2e` points the same server at the fixture API on http://127.0.0.1:8099. Use that when running the shared browser suite.

## Parity with talktoben.ai

Keep chat behavior aligned with the Next.js client: Worth asking bullets become tappable buttons (not plain text), audience `?for=` overlays do not show a “Tailored for” banner (the opening already names the company), and `/embed` keeps an audience opening when one is present. Shared browser tests below catch layout and visitor-flow drift; unit tests cover the Worth asking split.

## Shared browser tests

The suite lives in `talktoben.ai`. It covers visitor flows and appearance parity: region boxes, portrait alignment, the More menu type and scrollbar, the message-field outline, the tab icon, and the typing caret. Layout/appearance pixel gates allow a **4px** tolerance. Axe WCAG scans run as **report-only** in CI. Start this app with `pnpm start:e2e`, then from that repo:

```powershell
$env:PLAYWRIGHT_BASE_URL="http://127.0.0.1:4200"
pnpm test:e2e
```

Playwright starts the fixture and Next.js on port 3100, then compares the two pages. This app must already be running and calling the fixture. From the Next.js repo, `ANGULAR_APP_DIR` points at this checkout and the suite starts `pnpm start:e2e` itself. Each repo's cross-frontend job checks out the other frontend at the same branch when that branch exists, and `main` otherwise.

## Checks

```bash
pnpm docs:check
pnpm exec ng test --watch=false
pnpm build
```

`pnpm docs:check` requires a file summary and a comment on every export in `src/app`.

Unit tests cover `src/app` and must stay at 100% statements, branches, functions, and lines. `pnpm exec ng test --watch=false` fails when that drops. `src/main.ts` and `src/environments` are the bootstrap and the build-time API URLs, so they sit outside that gate. The browser suite covers the visitor flows.

## Deploy

Pushes to `main` publish a static build to S3 and invalidate CloudFront. The live hostname is `https://angular.talktoben.ai`. The workflow does not create the bucket, certificate, DNS record, or distribution. It runs once these GitHub repository variables exist:

| Variable                     | Purpose                               |
| ---------------------------- | ------------------------------------- |
| `AWS_ROLE_ARN`               | Role GitHub Actions assumes with OIDC |
| `AWS_REGION`                 | Region of the bucket                  |
| `S3_BUCKET`                  | Private bucket behind CloudFront      |
| `CLOUDFRONT_DISTRIBUTION_ID` | Distribution to invalidate            |

The sync does not delete objects that were removed from git. The production build calls `https://api.talktoben.ai`, and `?backend=python` calls `https://api.python.talktoben.ai`. Both APIs must allow `https://angular.talktoben.ai`.

`/embed` has no file of its own. Attach `deploy/spa-routing.js` as a CloudFront viewer-request function. It serves real files and rewrites every other path to `/index.html`.
