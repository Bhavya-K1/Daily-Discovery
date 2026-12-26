# Data model and recommendation logic

This describes the built version. The code is in [`src/engine`](../src/engine).

## Data

```mermaid
erDiagram
  PROFILE ||--o{ SHORTLIST : receives
  SHORTLIST ||--|{ OPPORTUNITY : contains
  PROFILE ||--o{ SAVED : keeps
  PROFILE ||--o{ OUTCOME : reports
  PROFILE ||--o{ SIGNAL : gives
  OPPORTUNITY ||--o{ SAVED : is
  OPPORTUNITY ||--o{ OUTCOME : has
  OPPORTUNITY ||--o{ SIGNAL : gets
```

### Opportunity

Stored in [`data/opportunities.json`](../data/opportunities.json).

| Field | Meaning |
| --- | --- |
| `id`, `title`, `organisation`, `summary`, `url` | What it is and where to act |
| `category`, `goals`, `interests` | Used for matching |
| `location` | `online` or `in-person`, with city and country |
| `opensOn`, `deadlines`, `startsOn`, `endsOn`, `alwaysOpen` | Dates. A listing can have several deadlines |
| `commitment`, `cost` | A label for people, plus a value for ranking |
| `eligibility` | Citizenship, residence, age, education, experience, student status and group rules, plus `confirm` for anything we cannot test |
| `nextAction`, `caution` | The first useful step, and anything to know first |
| `source` | Where it was checked, whether that was the organiser’s own page, and when |

### Kept in the browser

| Record | Contents |
| --- | --- |
| Profile | Answers from setup |
| Shortlists | The picks for each of the last 14 days |
| Saved, opened, outcomes | What was kept or opened, and what the person says happened |
| Dismissed, reports | Hidden listings and eligibility corrections |
| Signals | “More like this” and “Not interested”, with dates |
| Events | Up to 5,000 activity records for Insights |

## How a shortlist is made

```mermaid
flowchart LR
  A[All listings] --> B[Remove closed]
  B --> C[Remove ineligible]
  C --> D[Remove outside travel area]
  D --> E[Score]
  E --> F[Balance the list]
  F --> G[Explain]
```

### 1. Remove

Removal happens before scoring, so a strong match can never rescue a listing someone cannot use. Each rule returns one of three answers:

- **Met** or **not met**, when the person has given the detail.
- **Check**, when they have not, or when the rule cannot be tested. The listing stays in with a small penalty.

### 2. Score

| Part | Points | Full marks when |
| --- | --- | --- |
| Goals | 30 | Two goals match, or the only one chosen |
| Interests | 25 | Two interests match, or the only one chosen |
| Type of opportunity | 15 | It is a preferred type |
| Timing | 10 | The date is 2 to 45 days away |
| Place | 10 | It is in the person’s city. Remote gets 8 and elsewhere gets 6 |
| Effort | 10 | It fits the hours they can spare |

| Adjustment | Points |
| --- | --- |
| Learned from feedback | Between −12 and +12 |
| Shown in the last five days | −5 for each day, down to −15 |
| Has rules to check | −6 |
| Full time, when the person said not now | −15 |

These weights are a starting judgement, not the result of an experiment.

### 3. Balance

1. Take the best local, remote and global listing if it scores at least 40.
2. Add one “Something different” pick from outside the person’s usual types or interests, when there are enough listings.
3. Fill the remaining places by score.
4. Allow no type to take more than about a third of the list. This is relaxed only when fewer than five picks would remain.

Ties are broken by `id`, so the same inputs always give the same list.

### 4. Learn

Each tap adds or subtracts a small amount for the listing’s type and interests. The effect halves every 30 days, and the total is capped below the weight of goals or interests. Learning changes order only. It never removes a type of opportunity. People can see and forget each learned preference.

## News

Headlines come from Hacker News, including a search for startup stories, and from English DEV posts tagged product management. Titles are sorted into product, AI, technology and industry by keywords, which will sometimes be wrong. The panel alternates between topics linked to the person’s interests. News never affects the shortlist.

## Known limits

- One location is stored for each listing. Programmes with several cities carry a caution.
- Dates have no time zone. The deadline label gives the organiser’s time when it is known, so people should not leave it to the last day.
- Rules were read by hand and simplified. The organiser’s page is always the authority.
- Matching uses chosen tags, not the full text of a listing.

## Proposed

- Compare score weights once there is outcome data from many users.
- Track catalogue coverage by country, cost and type, to find groups who get weak shortlists.
- Use a language model to draft eligibility rules from a listing, with a person approving each one.
