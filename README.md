# Daily Discovery

A small daily shortlist of opportunities you can actually take up.

Daily Discovery brings together courses, fellowships, events, hackathons, travel, volunteering, grants and communities. It removes what has closed or what you cannot apply for, then ranks the rest by your goals, interests, location and time. A separate panel shows a few relevant headlines.

![The Today screen, with a daily shortlist on the left and a small news panel on the right](docs/images/today-desktop.jpg)

This is a first version of a product concept. It has not been tested with users, and it makes no claims about adoption or results.

## Run it

You need [Node.js](https://nodejs.org) 20 or later. There is nothing to install.

```sh
npm start
```

Open <http://127.0.0.1:4180>. Press Control-C in the terminal to stop.

If the port is in use, run `PORT=4181 npm start`. Opening `index.html` directly will not work, because browsers block the files it needs.

## Try it

1. Answer the four setup steps. The eligibility answers are optional.
2. Read why each pick matches you, and select a title for dates and rules.
3. Save a pick, then use **Give feedback** on another.
4. Go to **Explore** and select **Show what was removed**.
5. See a future day by adding a date to the address, such as <http://127.0.0.1:4180/?date=2027-02-04>. Nothing you do in a preview is saved.

## What works now and what does not

| Area | Works now | Proposed |
| --- | --- | --- |
| Opportunities | 32 real listings, checked on 23 December 2026. 29 were checked on the organiser’s site | Automatic collection, submissions and review |
| Shortlist | Eligibility checks, ranking, explanations and one different pick a day | Ranking tuned with data from many users |
| Feedback | Four corrections, with undo and visible learning | “Report a wrong detail” |
| Reminders | In the app, optional alerts while it is open, and calendar files | Email or push when the app is closed |
| News | Live headlines from Hacker News and DEV | More sources and better topic matching |
| Measures | Your own activity, in your browser | Weekly active users and retention across people |
| Your data | Stored in one browser, with download and delete | Accounts and sync |

Dates and rules change. Always confirm them on the organiser’s page. When dated listings close, the app removes them, so the catalogue needs regular updates.

## Update the listings

Edit [`data/opportunities.json`](data/opportunities.json), then run:

```sh
npm run check:data
```

This finds missing or invalid details, counts closed listings, and names any that were last checked more than 30 days ago. Take dates and rules from the organiser’s own page, and update `source.checkedOn` when you check them.

## Test

```sh
npm test
```

## Product documents

1. [Product requirements](docs/01-product-requirements.md)
2. [Personas and jobs to be done](docs/02-personas-and-jobs.md)
3. [User journey and application flow](docs/03-user-journey.md)
4. [Prioritised MVP backlog](docs/04-mvp-backlog.md)
5. [Wireframes](docs/05-wireframes.md)
6. [Data model and recommendation logic](docs/06-data-and-recommendations.md)
7. [Technical architecture](docs/07-technical-architecture.md)
8. [Analytics event plan](docs/08-analytics-plan.md)
9. [Privacy and responsible personalisation](docs/09-privacy-and-responsible-personalisation.md)

## Project layout

| Path | Contents |
| --- | --- |
| `src/engine` | Eligibility, ranking, reminders and measures |
| `src/ui` | Screens and styles |
| `src/news.js`, `src/store.js` | Headlines and browser storage |
| `data` | The opportunity catalogue |
| `tests`, `tools` | Automated tests, local server and data checker |
