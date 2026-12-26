# User journey and application flow

Everything on this page is built unless it is marked as proposed.

## Journey

| Stage | What the person does | What the app does | Risk to watch |
| --- | --- | --- | --- |
| Start | Answers four short steps | Explains that eligibility answers are optional and stay in the browser | Too many questions before any value |
| First shortlist | Scans the picks | Shows fit, date, commitment and next step | A poor first list ends the trial |
| Decide | Opens details, saves or gives feedback | Lists rules met and rules to check | Unclear rules |
| Act | Opens the organiser’s page | Records an open, not an application | The person leaves and we lose sight of the outcome |
| Return | Answers “What happened next?” | Records applied, started, not yet or decided against | The question feels like nagging |
| Follow up | Sees a reminder at 7 and 2 days | Shows it at the top of Today | Reminders need the app to be open |
| Adjust | Reviews what was learned | Lets them forget any of it | The list feels out of their control |

## Main flow

```mermaid
flowchart TD
  A[Open the app] --> B{Profile exists?}
  B -- No --> C[Four-step setup]
  C --> D
  B -- Yes --> D[Today]
  D --> E{Interested in a pick?}
  E -- No --> F[Give feedback]
  F --> D
  E -- Later --> G[Save]
  G --> H[Reminder at 7 and 2 days]
  H --> I
  E -- Yes --> I[Open the organiser's page]
  I --> J[Apply or register on their site]
  J --> K[Next visit: what happened next?]
  K --> L[Applied, started, not yet or decided against]
```

## What feedback does

| Choice | Listing | Future picks |
| --- | --- | --- |
| Show me more like this | Stays | Slightly more of its type and interests |
| Not interested | Hidden | Slightly less of its type and interests |
| Not eligible | Removed | No change, as this says nothing about taste |
| Already applied | Marked and tracked | Not suggested again |

## States that need care

- **Nothing fits:** the app says so and suggests changing travel or interests. It does not fill the list with poor matches.
- **All picks cleared:** the page ends for the day and links to Explore.
- **News fails:** the panel offers a retry, and the shortlist is not affected.
- **Browser storage is blocked:** a banner warns that changes will be lost.
