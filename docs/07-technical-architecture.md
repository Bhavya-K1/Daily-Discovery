# Technical architecture

## Built: version 0.1

The app runs entirely in the browser. It has no accounts, no database and no installed packages.

```mermaid
flowchart LR
  subgraph Browser
    UI[Screens<br>src/ui] --> Engine[Eligibility, ranking,<br>reminders, measures<br>src/engine]
    UI --> Store[Local storage<br>src/store.js]
    UI --> News[News<br>src/news.js]
  end
  Files[Static files and<br>opportunities.json] --> UI
  News --> HN[Hacker News search]
  News --> DEV[DEV articles]
```

| Choice | Why | Cost |
| --- | --- | --- |
| Plain JavaScript modules, no build step | Starts with one command and can be hosted as static files | No type checking |
| Data in browser storage | Private by default, with no server to run | No sync. Clearing the browser removes it |
| Hand-checked JSON catalogue | Quality can be controlled while testing demand | Does not scale |
| Rules and weights, not machine learning | Can be explained and tested, and works from the first day | Will not find subtle patterns |
| News fetched by the browser | No server or keys needed | Depends on two outside services |

### Safeguards

- A content security policy allows scripts and styles from the app only, and connections to the two news sources only.
- Listing and news text is inserted as text, never as HTML. News links must use `http` or `https`.
- The local server listens on this computer only, and refuses hidden files and paths outside the project.
- Each part fails separately. If news or storage fails, the shortlist still works.

### Tests

`npm test` runs 19 tests on dates, eligibility, ranking, learning, reminders, measures, news, storage and the catalogue. The screens were checked by hand in a Chromium browser at desktop and phone sizes. They have no automated tests yet, and other browsers have not been tested.

## Proposed: a version for many users

Build this only after a trial shows that people return.

```mermaid
flowchart LR
  Sources[Organiser feeds,<br>submissions] --> Collect[Collect]
  Collect --> Review[Human review]
  Review --> DB[(Catalogue)]
  Expire[Daily expiry and<br>link checks] --> DB
  App[Web app] --> API[API]
  API --> DB
  API --> Users[(Profiles)]
  Jobs[Reminder jobs] --> Mail[Email]
  Users --> Jobs
  App --> Events[(Consented events)]
```

| Step | Change | What can be reused |
| --- | --- | --- |
| 1 | Host the current app as static files | Everything |
| 2 | Add a consented events endpoint for the trial | Event names and measure definitions |
| 3 | Move the catalogue to a database with a review screen | Listing format and data checks |
| 4 | Add accounts and email reminders | Reminder rules |
| 5 | Run the engine on a server | The engine, which does not depend on the browser |

Collection should use feeds, APIs and submissions where the source permits it. Check each site’s terms before collecting from its pages.
