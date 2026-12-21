# Deals

This file covers the deal record: its fields, the stage probabilities and the
manual-probability rule. The pipeline board that deals move across is in pipeline.md;
expected-revenue and pipeline totals are in dashboard.md; the deal's timeline is in
activities.md; the deal table behaviour it shares with other records is in records.md.

## The deal record

**Deal** — `name`, `organization`, `primary_contact`, `stage` ∈ {New, Qualified,
Proposal, Negotiation, Won, Lost}, `value` (USD), `probability` (% of close), `close_date`
(expected or, once closed, actual). Each stage has a default probability (below). A deal
is **late** when it is still open and its `close_date` is strictly before today; a deal
with no `close_date` is never late. No grace period.

## Stage probabilities

| Stage | Default probability | Open? |
|---|---|---|
| New | 10% | open |
| Qualified | 25% | open |
| Proposal | 50% | open |
| Negotiation | 75% | open |
| Won | 100% | terminal |
| Lost | 0% | terminal |

Moving a deal to a stage sets its probability to that stage's default **unless** the
probability was set by hand, in which case the manual value is kept until the stage
changes again. (On a stage change, the new stage's default always wins and the manual
flag clears.)

## Deals table

The deals table follows the common table behaviour in records.md. Late deals stand out in
the table (and on their pipeline card). A deal still open after its expected close date is
the one that stands out.

Won/Lost are set from a deal's page or row, not by dragging (see pipeline.md).
