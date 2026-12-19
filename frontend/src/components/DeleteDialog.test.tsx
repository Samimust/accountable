import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DeleteDialog } from "./DeleteDialog";
import { ApiError } from "../lib/api";

describe("DeleteDialog", () => {
  it("shows the confirm copy, then deletes on confirm", async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();
    render(
      <DeleteDialog
        recordKind="organization"
        recordName="Globex"
        onConfirm={onConfirm}
        onClose={onClose}
      />,
    );
    expect(screen.getByText("Globex")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(onConfirm).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it("renders the blocker copy from a 409 payload and hides Delete", async () => {
    const onConfirm = vi
      .fn()
      .mockRejectedValue(
        new ApiError(409, "has_linked_records", [
          { type: "contacts", count: 3 },
          { type: "deals", count: 2 },
        ]),
      );
    render(
      <DeleteDialog
        recordKind="organization"
        recordName="Globex"
        onConfirm={onConfirm}
        onClose={vi.fn()}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("3 contacts and 2 deals");
    expect(alert).toHaveTextContent("Reassign or delete those first");
    // The Delete button is gone; only Close remains.
    expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
    expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();
  });
});
