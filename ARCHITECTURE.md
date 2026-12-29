# Architecture

A scan of handwritten notes becomes text that people check, and the checked
text becomes a pull request. This file follows a chunk along that path. A chunk
is one fragment of a page: a scan, its text and a status.

## Data flow

```
PDF ─ transcribe.py ─> store folder ─ load.ts ─> R2 (scans), D1 (chunks)
                                                       │
                          page <─ /api/*, /scan/* ─────┤
                            └── POST /api/review ─────>│
              checked texts ─ publish-bot.ts ─────────>│
                                                       │
                       GitHub pull request <─ hourly cron
```

| Edge | Code | What a reader of the edge can rely on |
| --- | --- | --- |
| PDF to store folder | `scripts/transcribe.py` | A chunk with an `.md` file is finished. The file names the program and prompt that produced it. No chunk starts `checked`: two machine readings that agree can both be wrong. |
| Store folder to D1 and R2 | `scripts/load.ts` | Scans upload first, so a chunk row always has its scan. A loaded chunk is left alone. |
| D1 and R2 to the page | `src/index.ts`, `src/library.ts` | An unpublished source opens only with a session. |
| Page to D1 | `src/review.ts`, `src/settlement.ts` | One review per person and chunk. Every change of status follows the rules below. |
| Checked texts to D1 | `scripts/publish-bot.ts` | Only chunks that no person has reviewed change. |
| D1 to GitHub | `src/export.ts` | Only published sources leave. A chunk counts as exported once its pull request exists. |

## Reading a chapter

The [router](web/router.ts) restores the link after sign-in. The
[reader](web/reader.tsx) opens the page containing a linked fragment, then
falls back to the requested manuscript page or the first available page.
Page numbers can skip missing scans.

[The library queries](src/library.ts) count open fragments for the course
index. A chapter request fetches its own text and two links within the same
course. The [indexes](migrations/0004_reader_indexes.sql) cover pending
fragments and chapter order. The order breaks ties by source ID.

The browser keeps one chapter's text so page turns need no API call.
Only the selected page mounts [fragments](web/chunk.tsx), renders formulas
and requests [scans](web/scan.tsx). If chapters grow to book length, keep
the page numbers and pending counts in the chapter response and fetch
the text a page at a time.

Each component imports its own adjacent stylesheet. The [theme](web/theme.css)
sets the shared UI tokens. The [logo](web/logo.tsx) uses the mark from
[the @caefisica header](https://github.com/caefisica/web/blob/master/layouts/_partials/ui/logo.html).

## Chunk states

| Status | Meaning |
| --- | --- |
| `disputed` | The two machine readings differ. |
| `blurry` | The scan is not legible enough for a machine reading. |
| `machine` | The machine readings agree. Nobody has confirmed them. |
| `checked` | People, or the maintainers' bot, settled the text. |

`src/settlement.ts` owns every transition:

- A chunk becomes `checked` when two people send the same text after
  normalisation (`src/text.ts`), or when the bot sends one. The transcriber
  compares its two readings by the same rule, and both read the ignored commands
  from `src/noise.json`.
- `checked` never goes back. A different text waits in `proposal`, which opens
  the chunk for review again.
- A proposal replaces the text when at least two people support it and they
  outnumber those who support the current text.
- Two people who confirm the current text drop the proposal.

Two people can review one chunk at the same moment. The write is guarded on the
state it was computed from. When another review changed that state first, the
Worker reads the chunk again and settles again.

A review stores how the person reached the text in `choice`: `a` confirms the
current text, `b` picks the transcriber's other reading, and `edit` is a
correction, or a vote for someone's correction.

## Export

The cron opens one pull request on `TARGET_REPO` with the chunks whose status
or text changed since the last export. Each chunk is one file,
`TARGET_DIR/<source>/pXX-cYY.md`. It states the status and, once checked, names
the reviewers whose text equals the final one. A `blurry` file carries no text.

- A batch holds at most `BATCH_MAX` files. It waits for `BATCH_MIN` changes, or
  for every chunk to be checked.
- The commit goes through GraphQL `createCommitOnBranch`, which GitHub signs.
  The git-data API would leave it unsigned, and `master` requires signatures.
- A run that fails deletes its branch, and the next run sends the same chunks.
- `chunks.export_pull` holds the pull request until it settles. Closing one
  unmerged means "send these again", and the next run does. To stop exporting a
  source, set `published` to `false` and load it again.
- Without `GITHUB_TOKEN` nothing is exported.

The same cron deletes expired sessions.

## Accounts

Sign-in is OAuth with PKCE (`src/auth.ts`). `src/account.ts` owns identities and
sessions. The site keeps an opaque id, the provider's display name and the
reviews. A session cookie holds a random token, and D1 holds only its hash. Requests that change state must come from the
site's own origin.
