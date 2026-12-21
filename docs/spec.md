# Accountable — Specification

This document describes Accountable as it stands today: a single-user sales CRM that
runs locally. It is the authoritative description of the product and the contract for
the build. The stack is in `docs/TECH_STACK.md`; the look follows the brand skill
(`.claude/skills/brand`).

The full spec is split by product area under `docs/specs/`. This page is the summary and
the index: read it first, then the area files for whatever you're working on.

## The product in short

Accountable is a business management system: a sales CRM that will grow into a full
Business OS. Today it is a complete sales CRM for one salesperson, running on their own
computer, with no internet needed — a private Salesforce that does the everyday CRM
essentials really well, and is sharp, modern and professional to use.

It has five sections: a **Dashboard** landing page (sales at a glance, with a line chart,
a bar chart and a pipeline visual), **Organizations**, **Contacts**, **Deals** and a
drag-and-drop **Pipeline** board. The four record kinds are organizations, contacts, deals
and activities; deals move through six stages (New, Qualified, Proposal, Negotiation, Won,
Lost), each with a default probability of close, and expected revenue is value × probability
over open deals. Contacts and deals have timelines of logged activities and automatic
stage-change entries, and activities can carry follow-ups that surface on the dashboard.

A React + Vite frontend gets all its data from a FastAPI backend that stores everything in
a local SQLite file via SQLAlchemy Core, seeded with realistic sample data on first run.
Money is integer USD cents throughout. The app ships in **light and dark mode**, switched by
a header toggle and driven by one set of colour tokens, and follows the brand. It runs with
three npm scripts (`npm run dev`, `npm test`, `npm run seed`), and its success is gated by a
human using every screen end to end in both modes with a clean console.

## Index of area files

- `docs/specs/overview.md` — the cross-cutting picture: problem, who and where, the
  five sections, architecture, how it runs, persistence and sample data, out of scope,
  the concerns, and the success criteria.
- `docs/specs/records.md` — organizations and contacts, and the behaviour every table
  shares (search, sort, add, edit, delete and delete-blocking).
- `docs/specs/deals.md` — the deal record, stage probabilities and the
  manual-probability rule.
- `docs/specs/pipeline.md` — the pipeline board: columns, drag-and-drop, live totals.
- `docs/specs/activities.md` — activities, timelines and follow-ups.
- `docs/specs/dashboard.md` — the dashboard section, the trailing-12-month window, and
  expected revenue and totals.
- `docs/specs/data-model.md` — the four tables and the shared backend domain helpers.
- `docs/specs/api.md` — the JSON API, recommended libraries and frontend data-fetching.
- `docs/specs/modes.md` — light and dark mode, and how the brand is applied across them.
- `docs/specs/testing.md` — the test strategy across backend, frontend and e2e.
