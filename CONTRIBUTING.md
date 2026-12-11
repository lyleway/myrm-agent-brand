# Contributing to myrm-agent-brand

This **closed-source** repository hosts the public marketing website and product documentation for [Myrm Agent](https://github.com/lyleway/myrm-agent). The MIT-licensed application (server, WebUI, desktop) lives in the main product repo, not here.

| Package | What to change |
| --- | --- |
| `myrm-website/` | Landing pages, download UX, legal pages, i18n copy |
| `myrm-docs/` | Mintlify docs (`docs/**/*.mdx`, `docs.json` navigation) |

## Before you open a PR

1. Read [ARCHITECTURE.md](ARCHITECTURE.md) and [_ARCH.md](_ARCH.md) for repo layout, deploy flow, and cross-package contracts.
2. For product behavior or API docs, also read the main repo guides linked from [docs.myrmagent.ai](https://docs.myrmagent.ai/docs/contributing/development-setup).
3. Run checks from `myrm-website/`:

```bash
cd myrm-website
bun install
bun run lint
bun run validate:locales
bun run validate:docs-slugs
bun run test
bun run validate:fractal-docs  # also covered by test; explicit for doc-only PRs
bun run validate:claims        # marketing claims vs product code, plus the unmeasured percentage, latency and speed-up scan of the app locales; needs myrm-agent/ checked out next to this repo (CI does that for you)
```

4. For docs-only changes in `myrm-docs/`, run:

```bash
cd myrm-docs
bun install
bun run lint  # type-checks the validator scripts
bun run validate:fractal-docs
bun run validate:private-refs
bun run validate:mdx  # the docs host skips the whole push if one page fails to parse
bun run validate:links
bun run validate:product-links  # needs myrm-agent/ checked out next to this repo (CI does that for you)
bun run validate:doc-refs
bun run validate:symbols  # needs myrm-agent/ checked out next to this repo (CI does that for you)
bun run validate:count-claims  # needs myrm-agent/ checked out next to this repo (CI does that for you)
bun run test
mint dev
```

Pull requests and pushes to `main` that touch `myrm-website/`, `myrm-docs/`, `.github/`, or the root Markdown files run `.github/workflows/brand-check.yml`, and so does a weekly schedule that re-checks the copy against the newest public code. The workflow checks out the public `myrm-agent` repo next to this one so the claims and symbol gates run as well.

## Conventions

- **Single README at repo root** — module details live in `_ARCH.md` files (see `ARCHITECTURE.md`).
- **Localized copy** — the website and the docs ship only Chinese and English: `myrm-website/locales/{zh,en}.json` are both complete; docs: `docs/` (en) and `docs/zh/` mirrors every en page.
- **Cite code by symbol, not line number** — docs and marketing copy name code as `` `symbol` in `path` ``; line numbers go stale on every edit, and `bun run validate:symbols` checks that the symbol exists in that file.
- **Counts that code can answer are registered** — a docs or website sentence such as "26 channels" or "17 artifact types inline" is bound to the code in `myrm-docs/scripts/doc-count-claim-registry.ts` (how to count it, the expected number, the sentence in both languages). When a count changes or a sentence is reworded, `bun run validate:count-claims` names the pages or locale files to update.
- **No build artifacts in git** — `out/`, `.next/`, `public/desktop-release.json`, `public/build-info.json` are generated locally or in CI.
- **Release** — production deploy: push `website-v*` tag → GHA → CF Deploy Hook; local emergency: `bun run release:website`. See [README.md](README.md).

## Where to learn more

- [Development setup (docs)](https://docs.myrmagent.ai/docs/contributing/development-setup)
- [Commit conventions (docs)](https://docs.myrmagent.ai/docs/contributing/commit-conventions)
- [Architecture overview (docs)](https://docs.myrmagent.ai/docs/contributing/architecture-overview)
