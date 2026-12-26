# Product requirements

Status: first release, version 0.1. This document marks what the app does now as **Built** and later ideas as **Proposed**.

No user research has been carried out yet. Statements about users are assumptions to test, and targets are left blank until there is a baseline.

## Problem

Useful opportunities are scattered across social media, newsletters, websites and community groups. People spend time searching, find things after the deadline, or read a whole listing before learning that they cannot apply.

## Product idea

Replace endless searching with a small daily shortlist of things a person can act on.

**Principle:** eligibility and actionability come before popularity. The app has no popularity score, and no listing can pay to rank higher.

## Who it is for

Students and early-to-mid-career professionals who want to learn, attend events, travel, meet people or explore new interests. See [personas and jobs](02-personas-and-jobs.md).

## Goals for the first release

1. Give someone a useful shortlist within minutes of their first visit.
2. Never show a listing whose published rules the person has said they do not meet.
3. Explain every pick with facts from the person’s own choices.
4. Make corrections quick, visible and reversible.

## Not in this release

- Accounts, sync or a shared server
- Automatic collection of listings
- Applying on someone’s behalf
- Email or push reminders
- Paid placement

## Requirements

| # | Requirement | How we know it works | Status |
| --- | --- | --- | --- |
| R1 | Set goals, interests, opportunity types, location, travel, education, experience and eligibility | Four steps. Eligibility answers are optional | Built |
| R2 | Remove closed and ineligible listings before ranking | Automated tests cover each rule | Built |
| R3 | Treat a missing answer as unknown | The listing stays in, with a rule to check | Built |
| R4 | Show 5 to 10 picks a day | The list stays the same all day and does not refill. Fewer appear if fewer fit | Built |
| R5 | Include nearby, remote and global picks | One of each when a good match exists and travel settings allow it | Built |
| R6 | Explain each pick | The text mentions only goals, interests and places that matched | Built |
| R7 | Show deadline, eligibility, cost, location, commitment and next step | All are visible without opening the detail view | Built |
| R8 | Save, dismiss and mark as applied | Dismiss and applied can be undone | Built |
| R9 | Accept corrections: not interested, not eligible, already applied, more like this | “Not eligible” removes the listing without changing taste | Built |
| R10 | Learn without narrowing too far | Learning is capped and fades. One pick a day comes from outside the usual choices, when available | Built |
| R11 | Remind people about deadlines | Reminders in the app at 7 and 2 days, plus a calendar file | Built |
| R12 | Filter by local, remote and global | Filters are on the Explore page | Built |
| R13 | Show relevant news separately | Up to five headlines in a distinct panel. The shortlist still works if news fails | Built |
| R14 | Measure use without treating a click as an application | The app asks what happened after a page was opened | Built for one device |
| R15 | Remind people when the app is closed | Email or push | Proposed |
| R16 | Keep the catalogue fresh automatically | Collection, review and expiry pipeline | Proposed |
| R17 | Sync between devices | Accounts | Proposed |

## Success measures

Definitions are in the [analytics plan](08-analytics-plan.md). The two that matter most at first are:

- **Share of weekly active users who open an application or registration page.** This tests whether the shortlist is actionable.
- **Share of recommendations flagged as ineligible.** This tests the core promise and acts as the guardrail.

Set targets after a first group of users has produced a baseline.

## Main risks

| Risk | Why it matters | Response |
| --- | --- | --- |
| Listings go out of date | A wrong deadline breaks trust | Every listing carries a source and a checked date. `npm run check:data` lists those older than 30 days |
| Collecting listings by hand does not scale | 32 listings run out quickly | Test demand first, then automate the sources that prove useful |
| Eligibility rules are misread | People could miss something they qualify for | Removed listings stay visible with the reason. Unclear rules become “check” |
| People do not return daily | There may not be enough new listings each day | Compare daily with weekly delivery in the first test |

## Questions to answer next

1. Will people give eligibility details before they see any value?
2. Is a daily shortlist better than a weekly one?
3. Which sources give listings that people act on?
4. Do people trust “Looks eligible”, or do they still check everything themselves?

A sensible first test is five to eight interviews, followed by a two-week trial with a small group using a hand-curated catalogue.
