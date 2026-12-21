# Activities, timelines & follow-ups

This file covers the activity record, the timelines it feeds on contacts and deals, and
follow-ups. How `stage_change` activities are stored is in data-model.md; where follow-ups
and recent activity appear on the dashboard is in dashboard.md.

## The activity record

**Activity** — `type` ∈ {note, call, email} (plus an internal `stage_change` type, see
data-model.md), relates to a contact **or** a deal, `description`, `happened_at` (when it
happened), optional `follow_up_date`, optional `follow_up_done`. A follow-up is
upcoming/overdue purely by `follow_up_date` vs. today, independent of `happened_at`.

## Activities, timelines, follow-ups

- From any contact or deal, log an activity (note/call/email) with an optional follow-up
  date. Activities can be edited and deleted.
- A follow-up shows on the dashboard as a task until marked done.
- When a deal moves stage (including to Won/Lost), an entry like "Moved from Proposal to
  Negotiation" appears automatically in its timeline and in the dashboard's recent
  activity.
- Timelines and recent activity order by `happened_at` newest first, with `created_at` as
  tiebreaker.
