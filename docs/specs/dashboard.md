# Dashboard

This file covers the dashboard section: what it shows, the trailing-12-month window, and
the expected-revenue and totals rules that the dashboard and the pipeline board share. The
shared domain helpers that compute these are in data-model.md; the `/api/dashboard`
payload is in api.md.

## The dashboard section

The dashboard is the landing section. Sales at a glance: revenue/deals won over trailing
12 months, open pipeline + expected revenue, a sales funnel, recent activity,
upcoming/overdue follow-ups. It must include a line chart, a bar chart and a pipeline
visual.

The dashboard's deals-won and revenue-won figures are bucketed by each deal's actual
close date over the trailing 12 months. Open pipeline and expected revenue sum each open
deal's value times its probability of close. The funnel shows how much value reaches each
stage. A deal still open after its expected close date stands out, in the deals table and
on its pipeline card. The dashboard must be visually stunning; which figures each chart
shows, and how, is the designer's call within these requirements.

## Expected revenue & totals

- **Expected revenue** and **pipeline totals** cover **open deals only** (New–Negotiation):
  Σ(value × probability).
- **Won** deals count only in "revenue won" on the dashboard.
- **Lost** deals count toward nothing.

## Dashboard window

- Deals-won and revenue-won charts span the **trailing 12 months**, bucketed by each
  deal's **actual close date**.

## Frontend

- **Dashboard**: line chart (revenue won, 12 months), bar chart (deals won per month, or
  pipeline value per stage), funnel visual, recent-activity list, follow-ups list. Follows
  the `dataviz` skill for chart design.
