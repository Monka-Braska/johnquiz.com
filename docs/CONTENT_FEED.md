# Content feed (update content without an app release)

Girma ships with a complete, offline-capable sample library:

- **21 devotionals** (three-week rotating calendar, clearly badged **Sample**)
- **126 Bible quiz questions** across 14 categories and 7 formats
- **15 curated reading plans** plus per-book and custom plan builders
- **The full King James Version Bible** (66 books, 1,189 chapters, 31,102 verses)

You can publish real devotionals, quizzes and plans from a JSON endpoint and
refresh them from inside the app — no rebuild or app-store release required.

## Where to configure it

Open **Profile → Settings → Content**, paste the full `https://` URL of your JSON
feed, and choose **Save & refresh**. The feed is cached in `localStorage` so the
updated content is available offline. **Use bundled content** removes the cache
and restores the sample library.

Build-time default: set `VITE_CONTENT_URL` (optional) to pre-fill the feed URL
in new installations (the UI field remains editable).

## Feed format

A single JSON object. Every top-level array is optional; omitted arrays leave
the bundled content untouched.

```json
{
  "version": "2026.12.1",
  "updatedAt": "2026-12-24T06:00:00.000Z",
  "devotionals": [],
  "quizzes": [],
  "plans": []
}
```

Items are merged **by `id`**:

- Same `id` as a bundled item → the remote item replaces it.
- New `id` → the item is appended to the library.
- Every accepted remote item is flagged `source: "production"`; bundled items
  stay `source: "sample"` and display a **Sample** badge in the UI.
- Invalid items are dropped safely instead of breaking the app.

### Devotional

```json
{
  "id": "dev-new-mercies",
  "day": 22,
  "title": "New Every Morning",
  "theme": "Grace",
  "scriptureRef": "Lamentations 3:22-23",
  "passageRefs": ["Lamentations 3:22-23"],
  "art": "sunrise",
  "excerpt": "Mercy meets you before you earn it.",
  "teaching": ["Paragraph one…", "Paragraph two…"],
  "explanation": ["Context paragraph…"],
  "application": ["Practice one…", "Practice two…"],
  "reflectionQuestions": ["Question one?", "Question two?"],
  "prayer": "Father, thank You for new mercies…",
  "challenge": "Name three mercies from today.",
  "estimatedMinutes": 8
}
```

- `art`: one of `sunrise`, `still-waters`, `olive-branch`, `lamp`,
  `mountain-path`, `dove`, `open-book`, `mustard-seed`, `shepherd`, `vine`.
- `passageRefs` are resolved against the bundled KJV at runtime, so use valid
  references such as `"John 3:16"`, `"Psalm 23:1-6"` or `"Romans 8:28"`.
- `day` orders devotionals in the rotating calendar. Dates map deterministically
  across the sorted list, so adding or replacing items updates every device on
  refresh.

### Quiz question

```json
{
  "id": "q-new-001",
  "category": "new-testament",
  "difficulty": "beginner",
  "format": "multiple-choice",
  "prompt": "Who wrote the Gospel of Luke?",
  "options": ["Luke", "Paul", "Peter", "John"],
  "answer": 0,
  "explanation": "The opening verses show the author compiling an orderly account…",
  "scriptureRef": "Luke 1:1-4"
}
```

Supported `category` values: `old-testament`, `new-testament`, `life-of-jesus`,
`apostles`, `women`, `men`, `characters`, `books`, `events`, `parables`,
`holy-spirit`, `christian-living`, `doctrines`, `general`.

Supported `difficulty` values: `beginner`, `intermediate`, `advanced`.

Supported `format` values and required fields:

| format | required fields |
| --- | --- |
| `multiple-choice`, `true-false`, `scripture-id`, `who-said-it`, `complete-verse` | `options` (array of strings), `answer` (0-based index) |
| `fill-blank` | `answer` (string) and optional `accepted` (extra accepted strings) |
| `match` | `pairs` array of at least 2 `{ "left": "…", "right": "…" }` objects |

All questions require `prompt`, `explanation` and `scriptureRef`. Keep answer
keys correct and cite a real scripture reference — the app displays the
explanation and links the reference straight to the Bible reader.

### Reading plan

```json
{
  "id": "plan-advent",
  "title": "A Quiet Advent",
  "subtitle": "Four weeks of hope",
  "description": "A gentle daily reading through the promises of the Messiah.",
  "category": "topical",
  "days": 28,
  "chapters": ["isaiah:7", "isaiah:9", "luke:1", "…"],
  "paceLabel": "About 1 chapter a day",
  "intensity": "gentle",
  "art": "lamp"
}
```

- `chapters` are canonical chapter ids in `bookId:chapter` form, in reading
  order (use the bundled book ids, e.g. `genesis`, `psalms`, `john`,
  `1corinthians`; chapter numbers are 1-based).
- Invalid chapter ids are filtered out; at least one valid chapter is required.
- `days` is clamped to `1…chapters.length`.
- `category` values: `full-bible`, `new-testament`, `old-testament`, `gospels`,
  `book`, `topical`, `custom`.

## Hosting & CORS

Host the JSON on any static host or CDN. The server must send an
`Access-Control-Allow-Origin` header that allows your Girma origin (or `*`), and
should be served over HTTPS. The app requests the feed with
`Accept: application/json` and a 12-second timeout.

The client sanitises every entry in `src/services/content.ts`, so a malformed
feed cannot crash the app. Remote content is cached under
`grace:content:remote:v1` and merged over the bundled library by
`buildContentCollection`.
