# Analytics event plan

**Built:** events are recorded in the browser and used on the Insights page. Nothing is sent anywhere.
**Proposed:** measures across users, which need a consented service.

## One rule

Opening an organiser’s page shows interest. It does not prove that someone applied. The app counts an application only when the person says so, and calls it self-reported.

## Measures

| Measure | Definition | Status |
| --- | --- | --- |
| Weekly users opening an application page | Users with `link_opened` in 7 days ÷ users active in 7 days | Calculation tested. Needs many users |
| Pages opened from the shortlist | Shown picks opened ÷ picks shown | Built for one person |
| Application-start rate | Opened listings reported as started or applied ÷ listings opened | Built for one person |
| Saved to applied | Saved listings reported as applied ÷ listings saved | Built for one person |
| Flagged as ineligible | Shown picks currently marked “Not eligible” ÷ picks shown | Built for one person |
| Relevance rating | Average of the latest 1 to 5 rating for each day | Built for one person |
| Day 7 and Day 30 retention | Users active exactly 7 or 30 days after their first day ÷ users who joined at least that long ago | Calculation tested. Needs many users |
| Reminder to action | Reminders followed by an open or a reported outcome within 7 days ÷ reminders shown | Built for one person |
| Self-reported completion | Opened listings reported as applied ÷ listings opened | Built for one person |

Read each measure with its numerator and denominator. Small samples swing widely.

## Events

| Event | Sent when | Properties |
| --- | --- | --- |
| `onboarding_completed` | Setup is finished | Number of goals, interests and types |
| `app_opened` | The app loads with a profile | None |
| `shortlist_built` | A new day’s picks are created | Date, listing ids |
| `opportunity_viewed` | Details are opened | Listing id |
| `link_opened` | The organiser’s page is opened | Listing id, where from |
| `opportunity_saved`, `opportunity_unsaved` | The saved list changes | Listing id |
| `feedback_given`, `feedback_undone` | A correction is made or undone | Listing id, type |
| `listing_restored` | A hidden listing is put back | Listing id |
| `outcome_reported`, `outcome_undone` | A status is set or undone | Listing id, status |
| `reminder_shown` | A reminder first appears | Listing id, days left |
| `calendar_exported` | A calendar file is downloaded | Listing id |
| `relevance_rated` | The shortlist is rated | Date, score |
| `news_opened` | A headline is opened | Topic, source |
| `filter_used` | An Explore filter changes | Filter, value |
| `profile_updated` | Preferences are saved | None |
| `learning_reset` | A learned preference is forgotten | Tag |

Profile answers such as age, citizenship and gender are never copied into events.

## Before sharing events with a server

1. Ask for consent, and keep the app fully usable without it.
2. Send a random id, never a name or email address.
3. Leave out eligibility answers. A `feedback_given` event marked “Not eligible” can hint at them, so report it only in totals.
4. Set a deletion date and honour deletion requests.

## How to read the results

| If you see | It may mean | Look at |
| --- | --- | --- |
| Many opens, few reported starts | Listings disappoint, or people skip the question | Talk to people who opened and stopped |
| High ineligible flags | Rules are missing or wrong | The flagged listings first |
| High relevance, low opens | Interesting but not actionable | Deadlines, cost and commitment |
| Ratings fall after two weeks | Too many repeats | Catalogue size and repeat rate |
