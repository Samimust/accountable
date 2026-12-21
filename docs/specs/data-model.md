# Data model & domain helpers

This file covers the data model (the four tables) and the shared backend domain helpers
that keep the board and dashboard consistent. The API that reads and writes this data is
in api.md.

## Data model (SQLite via SQLAlchemy Core)

Tables (snake_case; all have `id` integer PK, `created_at`, `updated_at` timestamps):

**organizations**
| column | type | notes |
|---|---|---|
| name | text, required | |
| website | text | |
| industry | text | |
| notes | text | |

**contacts**
| column | type | notes |
|---|---|---|
| name | text, required | |
| email | text | |
| phone | text | |
| job_title | text | |
| organization_id | FK → organizations | required |
| status | text | lead \| qualified \| customer |

**deals**
| column | type | notes |
|---|---|---|
| name | text, required | |
| organization_id | FK → organizations | required |
| primary_contact_id | FK → contacts | required; contact should belong to the org |
| stage | text | New \| Qualified \| Proposal \| Negotiation \| Won \| Lost |
| value | integer (USD cents) | money is stored as integer cents everywhere; format to dollars at the edges |
| probability | integer 0–100 | |
| probability_is_manual | boolean | default false; cleared on stage change (Concern 3) |
| close_date | date, nullable | expected or actual; null ⇒ never late |
| board_position | numeric/float | ordering key within a stage column (Concern 1) |

**activities**
| column | type | notes |
|---|---|---|
| type | text | note \| call \| email \| stage_change (last is internal, §Concern 5) |
| contact_id | FK → contacts, nullable | exactly one of contact_id / deal_id set |
| deal_id | FK → deals, nullable | |
| description | text | |
| happened_at | datetime | ordering key, newest first |
| follow_up_date | date, nullable | |
| follow_up_done | boolean | default false |

Notes:
- **Stage changes are activities** of `type = stage_change`, attached to the deal, with
  `description` = "Moved from X to Y". This makes each timeline and the recent-activity
  feed one ordered query (Concern 5). `stage_change` activities never carry follow-ups and
  aren't user-editable.
- `board_position` is a sort key within a stage. A float (or gap-based integer) lets a
  card be inserted between two others without renumbering everything; renormalise if gaps
  get tight.
- Enumerations (status, stage, type) are validated in Pydantic and kept as text in SQLite.

## Shared domain helpers (single source of truth)

To keep the board and dashboard consistent (Concern 6), one backend module computes:
- `is_open(stage)`, `is_late(deal, today)`, `stage_default_probability(stage)`.
- `expected_revenue(deals)` = Σ value×probability/100 over **open** deals (value in cents;
  use integer/rounded arithmetic so results stay in whole cents).
- Dashboard aggregates: won deals & revenue bucketed by `close_date` month over the
  trailing 12 months; funnel value per stage; recent activity; follow-ups
  upcoming/overdue.

"Today" is a single injectable function so tests can freeze the clock (Concern 4).
