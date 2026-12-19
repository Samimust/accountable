import { describe, it, expect } from "vitest";
import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createColumnHelper, type ColumnDef } from "@tanstack/react-table";
import { DataTable } from "./DataTable";

interface Row {
  name: string;
  value: number;
}

const col = createColumnHelper<Row>();
const columns = [
  col.accessor("name", { header: "Name", cell: (c) => c.getValue() }),
  col.accessor("value", { header: "Value", cell: (c) => c.getValue() }),
] as ColumnDef<Row, unknown>[];

const data: Row[] = [
  { name: "Charlie", value: 30 },
  { name: "Alice", value: 10 },
  { name: "Bob", value: 20 },
];

function Harness() {
  const [filter, setFilter] = useState("");
  return (
    <>
      <input
        aria-label="search"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
      />
      <DataTable data={data} columns={columns} globalFilter={filter} />
    </>
  );
}

function rowNames(): string[] {
  return screen
    .getAllByRole("row")
    .slice(1) // skip header
    .map((r) => r.querySelector("td")?.textContent ?? "");
}

describe("DataTable", () => {
  it("filters by the global search value", async () => {
    render(<Harness />);
    expect(rowNames()).toEqual(["Charlie", "Alice", "Bob"]);
    await userEvent.type(screen.getByLabelText("search"), "ali");
    expect(rowNames()).toEqual(["Alice"]);
  });

  it("sorts ascending then descending when a header is clicked", async () => {
    render(<Harness />);
    const header = screen.getByText("Name");
    await userEvent.click(header);
    expect(rowNames()).toEqual(["Alice", "Bob", "Charlie"]);
    await userEvent.click(header);
    expect(rowNames()).toEqual(["Charlie", "Bob", "Alice"]);
  });
});
