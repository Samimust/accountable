# Organizations & Contacts

This file covers the two record kinds without a section file of their own —
organizations and contacts — together with the behaviour every table shares (search,
sort, add, edit, delete and delete-blocking). Deals have their own area file (deals.md);
the data model behind every record is in data-model.md.

## Record kinds

**Organization** — `name`, `website`, `industry`, `notes`. Has many contacts and many
deals.

**Contact** — `name`, `email`, `phone`, `job_title`, `organization` (belongs to one),
`status` ∈ {lead, qualified, customer}. A "lead" is just a contact with lead status;
there's no separate leads list.

(The **Deal** record kind is defined in deals.md, and **Activity** in activities.md.)

## Behaviour on every table

- Search box, click-to-sort column headers, "add new" action, and edit + delete per row.
  Adding a record from a table is how a new deal, lead or customer is created. (This
  per-table search is separate from the top-bar search across all three record kinds in
  accounts.md.)
- **Delete asks first.** The dialog says what will happen to linked records.
- **Delete is blocked while links remain.** An organization with any contacts or deals,
  or a contact with any deals or activities, cannot be deleted. The dialog names the
  blockers and asks the user to reassign or delete those first. Nothing is cascaded or
  silently detached.
  - A deal with activities **can** be deleted; deleting a deal removes its own
    activities. *(This is the one cascade allowed by omission; if unwanted, treat a deal's
    activities as blockers too — flagged as a small decision.)*

## Detail pages

- **Detail pages** for org / contact / deal, each showing linked records and (contact,
  deal) a timeline. "Log activity" and "change stage"/"mark Won/Lost" live here.

The contact detail page shows its organization and its timeline; the organization detail
page shows its contacts and deals. The deal detail page is covered in deals.md and the
timeline in activities.md. Every detail page also shows **who added** the record (see
accounts.md).

## Reusable table component

- **Reusable table component** wrapping TanStack Table: search, sortable headers, add
  button, row edit/delete, and a delete-confirm dialog that reads the 409 blocker payload.

The 409 blocker payload is defined in api.md.
