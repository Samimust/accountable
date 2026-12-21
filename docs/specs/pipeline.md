# Pipeline board

This file covers the pipeline board: its columns, drag-and-drop behaviour, and its live
totals. The deal record and stage probabilities are in deals.md; the shared
expected-revenue maths behind the totals is in dashboard.md and data-model.md;
`board_position` is defined in data-model.md.

## Pipeline board

- One column per **open** stage: New, Qualified, Proposal, Negotiation. Won and Lost are
  **not** columns.
- Drag a card to another column → change the deal's stage (and its probability, per
  deals.md). Drag within a column → change its place. A card stays exactly where it's
  dropped, across refresh and restart.
- Add a new deal straight into a column; it starts at that stage.
- Board shows total value and expected revenue of open deals; each column shows its own.
  Totals update the moment a card moves.
- Won/Lost are set from a deal's page or row, not by dragging.

## Frontend

- **Pipeline board**: four columns, dnd-kit sortable; per-column and board totals from the
  same helper the backend uses (the board reads `expected_revenue` semantics from the API,
  recomputing optimistically on drop and reconciling with the server). Late cards are
  visibly marked.
