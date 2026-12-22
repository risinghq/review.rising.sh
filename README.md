<a href="https://rising.sh"><picture><source media="(prefers-color-scheme: dark)" srcset="https://rising.sh/brand/rising-sh-dark.svg"><img alt="rising.sh" src="https://rising.sh/brand/rising-sh-light.svg" height="28"></picture></a>

# review.rising.sh

Handwritten lecture notes, transcribed by machine and corrected by people. A
reader sees each scan beside its text and can correct any fragment, also after
it was reviewed. No git knowledge is needed.

Licence: Apache 2.0. Every review is published under it.

## How it works

- A Cloudflare Worker serves the page and the API. D1 holds sources, chunks,
  reviews and accounts. R2 holds the scans.
- `/` lists the sources, `/leer/<source>` shows a whole source, and `/revisar`
  is the queue, one chunk at a time.
- Anyone reads a source whose `published` flag is set. The flag says its
  licence is settled. The library lists the other sources, but only signed-in
  users open them, and they are never exported.
- Sign-in is Google or GitHub (OAuth with PKCE). The site keeps an opaque id,
  the provider's display name and the review text.
- A reviewer is limited to `REVIEWS_PER_MINUTE` reviews.

### Review rules

- Each chunk has a status: `disputed` (two machine readings differ), `blurry`,
  `machine` or `checked`.
- A chunk becomes `checked` when two people send the same text after
  normalisation (`src/text.ts`), or when the maintainers send a text compared
  with the scan (see [Check a source](#check-a-source)). Agreement of the
  machine readings is not accuracy, so no chunk starts `checked`.
- A checked chunk stays open. A different text waits as its proposal and
  returns the chunk to the queue. The proposal replaces the text when at least
  two people support it and they outnumber those who support the current text.
  Two people who confirm the current text drop the proposal.
- The queue serves `disputed`, then `blurry`, then proposals, then `machine`.

### Export

An hourly cron (`src/export.ts`) opens one pull request on `TARGET_REPO` with
the chunks of published sources whose status or text changed since the last
export. Each goes to `TARGET_DIR/<source>/pXX-cYY.md`, which states its status
and, once checked, names the reviewers whose text equals the final one. A
`blurry` file carries no text.

A batch holds at most `BATCH_MAX` files. It waits for `BATCH_MIN` changes, or
for every chunk to be checked. The commit is made through GraphQL
`createCommitOnBranch`, which GitHub signs; the git-data API would leave it
unsigned, and `master` requires verified signatures. A run that fails removes
its branch, and the next run sends the same chunks. Without `GITHUB_TOKEN` the
cron does nothing.

## Layout

- `web/`: the page, in Solid with `@risinghq/ui`. `web/reflow.ts` joins the line
  breaks a transcript copies from the paper.
- `src/index.ts`: requests. `src/routes.ts`: the paths the Worker answers before
  the page. `src/library.ts`: sources and their chunks. `src/review.ts`: queue
  and submit. `src/auth.ts`: sign-in.
- `migrations/`: the D1 schema.
- `scripts/`: transcribe, load and check a source.
- `cloudflare.config.ts`: bindings and domain.

## Develop

```sh
bun install
API=https://review.rising.sh bun run dev
bun run typecheck
bun run test
```

`API` is the Worker that answers the API. Without it the page expects one on
`http://localhost:8787`. Tests run the real queue and submit code against an
in-memory SQLite loaded with `migrations/` (`test/d1.ts`).

## Deploy

```sh
bunx cf d1 migrations apply 39b2ebec-b6bb-492b-8f97-08583bcaf564 --profile risinghq
bun run build
bunx cf deploy --profile risinghq --secrets-file FILE
```

Apply migrations before the deploy that needs them. `FILE` holds
`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GITHUB_CLIENT_ID` and
`GITHUB_CLIENT_SECRET`, and `GITHUB_TOKEN` for the export: a fine-grained token
with Contents and Pull requests write on `TARGET_REPO`. Pass it only when a
secret changes. Each OAuth client must list
`https://review.rising.sh/auth/<provider>/callback`.

## Add a source

1. Transcribe the PDF. `TRANSCRIBE_COMMAND` is any program that reads an image
   and prints its text; the script's header describes its options and output.

   ```sh
   export TRANSCRIBE_COMMAND='my-model --image {image} {prompt}'
   uv run scripts/transcribe.py SOURCE.pdf STORE/landi-15
   ```

2. Write `STORE/landi-15/source.json`. The folder name is the source id.

   ```json
   {
     "course": "Física Estadística",
     "title": "Gases de Bose",
     "author": "Gabriel Landi",
     "url": "https://www.fmt.if.usp.br/~gtlandi/courses/stat-mech.html",
     "licence": "Apache 2.0",
     "published": true,
     "position": 16
   }
   ```

   Set `published` to `false` and `licence` to `null` until the author's licence
   is confirmed for that course. Correct the file and load it again to publish.

3. Load it. Loaded chunks are left alone, so a second run is safe.

   ```sh
   bun scripts/load.ts STORE/landi-15 --dry-run
   bun scripts/load.ts STORE/landi-15
   ```

## Check a source

```sh
bun scripts/check.ts DIR/landi-01 --dry-run
bun scripts/check.ts DIR/landi-01
```

The folder holds one `pXX-cYY.md` per chunk with its final text, in Markdown
with LaTeX formulas. The script marks those chunks `checked` and names `Bot` as
the reviewer. A chunk that two people checked keeps their text. Run it again
with a corrected file to publish the correction.
