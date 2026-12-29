<a href="https://rising.sh"><picture><source media="(prefers-color-scheme: dark)" srcset="https://rising.sh/brand/rising-sh-dark.svg"><img alt="rising.sh" src="https://rising.sh/brand/rising-sh-light.svg" height="28"></picture></a>

# review.rising.sh

Handwritten lecture notes, transcribed by machine and corrected by people. A
reader sees each scan beside its text and can correct any fragment, also after
it was reviewed. No git knowledge is needed.

Licence: Apache 2.0. Every review is published under it.

## How it works

- A Cloudflare Worker serves the page and the API. D1 holds sources, chunks,
  reviews and accounts. R2 holds the scans.
- `/` lists chapters by course. Open a chapter to compare one page at a
  time, enlarge a scan or sign in to correct a fragment.
- Anyone reads a source whose `published` flag is set. The flag says its
  licence is settled. The library lists the other sources, but only signed-in
  users open them, and they are never exported.
- Sign-in is Google or GitHub (OAuth with PKCE). The site keeps an opaque id,
  the provider's display name and the review text.
- A reviewer is limited to `REVIEWS_PER_MINUTE` reviews.
- A text is settled when two people agree on it, and it can be corrected again
  later. An hourly cron sends settled texts to `TARGET_REPO` as a pull request.

[ARCHITECTURE.md](ARCHITECTURE.md) has the data flow, the chunk states and the
export rules.

## Layout

- `web/`: the page, in Solid with `@risinghq/ui`.
- `src/`: the Worker. `src/index.ts` routes requests, and `src/contract.ts` holds
  the types and rules that the page shares with it.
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
`http://localhost:8787`. Tests run the real submit code against an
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
bun scripts/publish-bot.ts DIR/landi-01 --dry-run
bun scripts/publish-bot.ts DIR/landi-01
```

The folder holds one `pXX-cYY.md` per chunk with its final text, in Markdown
with LaTeX formulas. The script marks those chunks `checked` and names `Bot` as
the reviewer. A chunk that any person has reviewed is left alone. Run it again
with a corrected file to publish the correction.
