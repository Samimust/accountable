import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DealForm } from "./DealForm";
import type { Contact, Deal, Organization } from "../../lib/types";

const orgs: Organization[] = [
  {
    id: 1,
    name: "Acme",
    website: null,
    industry: null,
    notes: null,
    created_at: "",
    updated_at: "",
  },
];

const contacts: Contact[] = [
  {
    id: 7,
    name: "Pat",
    email: null,
    phone: null,
    job_title: null,
    organization_id: 1,
    status: "lead",
    created_at: "",
    updated_at: "",
  },
];

function dealAt(stage: Deal["stage"], probability: number, manual: boolean): Deal {
  return {
    id: 3,
    name: "A deal",
    organization_id: 1,
    primary_contact_id: 7,
    stage,
    value: 100_000,
    probability,
    probability_is_manual: manual,
    close_date: null,
    board_position: 0,
    is_late: false,
    created_at: "",
    updated_at: "",
  };
}

async function save() {
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
}

describe("DealForm manual-probability flag (§1.4)", () => {
  it("keeps probability_is_manual false when an unrelated field is edited", async () => {
    // A deal at its stage default (not manual). The user renames it and saves
    // without touching probability: it must stay non-manual.
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(
      <DealForm
        initial={dealAt("Qualified", 25, false)}
        organizations={orgs}
        contacts={contacts}
        onSubmit={onSubmit}
        onCancel={() => {}}
      />,
    );
    const name = screen.getByLabelText("Name");
    await userEvent.clear(name);
    await userEvent.type(name, "Renamed deal");
    await save();
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      probability: 25,
      probability_is_manual: false,
    });
  });

  it("flags manual when the user changes the probability by hand", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(
      <DealForm
        initial={dealAt("Qualified", 25, false)}
        organizations={orgs}
        contacts={contacts}
        onSubmit={onSubmit}
        onCancel={() => {}}
      />,
    );
    const prob = screen.getByLabelText("Probability (%)");
    await userEvent.clear(prob);
    await userEvent.type(prob, "40");
    await save();
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      probability: 40,
      probability_is_manual: true,
    });
  });

  it("preserves an existing manual flag on an unrelated edit", async () => {
    // Already manual at a value that happens to equal the stage default: an
    // unrelated edit must not clear the manual flag.
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(
      <DealForm
        initial={dealAt("Qualified", 25, true)}
        organizations={orgs}
        contacts={contacts}
        onSubmit={onSubmit}
        onCancel={() => {}}
      />,
    );
    const name = screen.getByLabelText("Name");
    await userEvent.type(name, " (edited)");
    await save();
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      probability: 25,
      probability_is_manual: true,
    });
  });
});

describe("DealForm new-deal probability (§1.4)", () => {
  async function fillNewDeal() {
    await userEvent.type(screen.getByLabelText("Name"), "Fresh deal");
    await userEvent.selectOptions(
      screen.getByLabelText("Organization"),
      "1",
    );
    await userEvent.selectOptions(
      screen.getByLabelText("Primary contact"),
      "7",
    );
  }

  it("takes the stage default (not manual) when the stage is switched and probability is untouched", async () => {
    // Regression: switching New -> Proposal without touching probability must
    // send 50 / manual=false, not the leftover New default flagged manual.
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(
      <DealForm
        organizations={orgs}
        contacts={contacts}
        onSubmit={onSubmit}
        onCancel={() => {}}
      />,
    );
    await userEvent.selectOptions(screen.getByLabelText("Stage"), "Proposal");
    await fillNewDeal();
    await save();
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      stage: "Proposal",
      probability: 50,
      probability_is_manual: false,
    });
  });

  it("flags manual when the user hand-edits the probability on a new deal", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(
      <DealForm
        organizations={orgs}
        contacts={contacts}
        onSubmit={onSubmit}
        onCancel={() => {}}
      />,
    );
    const prob = screen.getByLabelText("Probability (%)");
    await userEvent.clear(prob);
    await userEvent.type(prob, "35");
    await fillNewDeal();
    await save();
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      probability: 35,
      probability_is_manual: true,
    });
  });
});
