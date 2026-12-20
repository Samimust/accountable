import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import type { Deal } from "../../lib/types";
import { STAGE_COLOR, type Stage } from "../../lib/stages";
import { columnTotals } from "../../lib/pipeline";
import { formatUSDWhole } from "../../lib/money";
import { Card } from "./Card";

interface Props {
  stage: Stage;
  deals: Deal[];
  onAdd: (stage: Stage) => void;
}

export function Column({ stage, deals, onAdd }: Props) {
  const { setNodeRef, isOver } = useDroppable({
    id: `col-${stage}`,
    data: { stage, columnId: stage },
  });
  const totals = columnTotals(deals);

  return (
    <div
      ref={setNodeRef}
      className={`col${isOver ? " drop-over" : ""}`}
      data-testid={`column-${stage}`}
    >
      <div className="ch">
        <span className="sw" style={{ background: STAGE_COLOR[stage] }} />
        <b>{stage}</b>
        <span className="n">{totals.count}</span>
      </div>
      <div className="ct">
        Value{" "}
        <b className="mono" data-testid={`col-value-${stage}`}>
          {formatUSDWhole(totals.value)}
        </b>{" "}
        · Exp{" "}
        <b className="mono" data-testid={`col-expected-${stage}`}>
          {formatUSDWhole(totals.expected)}
        </b>
      </div>
      <SortableContext items={deals.map((d) => d.id)} strategy={verticalListSortingStrategy}>
        {deals.map((d) => (
          <Card key={d.id} deal={d} />
        ))}
      </SortableContext>
      <button className="addcard" onClick={() => onAdd(stage)}>
        + Add deal
      </button>
    </div>
  );
}
