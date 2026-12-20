import { useEffect, useMemo, useState } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { useMutation, useQuery } from "@tanstack/react-query";
import { api } from "../lib/api";
import type { Deal } from "../lib/types";
import {
  OPEN_STAGES,
  DEFAULT_PROBABILITY,
  type Stage,
} from "../lib/stages";
import {
  boardTotals,
  groupByStage,
  positionForDrop,
} from "../lib/pipeline";
import { formatUSDWhole } from "../lib/money";
import { Column } from "../components/board/Column";
import { Card } from "../components/board/Card";
import { Modal } from "../components/Modal";
import { DealForm } from "../components/forms/DealForm";
import { useInvalidateAll } from "../lib/hooks";
import type { Contact, Organization } from "../lib/types";

function stageOf(id: string | number, deals: Deal[]): Stage | null {
  if (typeof id === "string" && id.startsWith("col-")) {
    return id.slice(4) as Stage;
  }
  const deal = deals.find((d) => d.id === Number(id));
  return deal ? deal.stage : null;
}

export default function Pipeline() {
  const invalidate = useInvalidateAll();
  const [addStage, setAddStage] = useState<Stage | null>(null);
  const [activeId, setActiveId] = useState<number | null>(null);
  // Local working copy so totals and order update the moment a card moves.
  const [deals, setDeals] = useState<Deal[]>([]);

  const { data = [], isLoading, isError } = useQuery({
    queryKey: ["deals"],
    queryFn: () => api.deals(),
  });
  const { data: orgs = [] } = useQuery({
    queryKey: ["organizations"],
    queryFn: () => api.organizations(),
  });
  const { data: contacts = [] } = useQuery({
    queryKey: ["contacts", "all"],
    queryFn: () => api.contacts(),
  });

  // Keep the working copy in step with fetched data.
  useEffect(() => {
    setDeals(data);
  }, [data]);

  const createM = useMutation({
    mutationFn: (d: Partial<Deal>) => api.createDeal(d),
    onSuccess: invalidate,
  });
  const moveM = useMutation({
    mutationFn: ({ id, patch }: { id: number; patch: Partial<Deal>; prev: Deal[] }) =>
      api.updateDeal(id, patch),
    // Roll the optimistic move back if the server rejects it; otherwise the
    // card would sit in its new slot until a manual refresh.
    onError: (_err, vars) => {
      setDeals(vars.prev);
    },
    onSuccess: invalidate,
  });

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  );

  const grouped = useMemo(() => groupByStage(deals), [deals]);
  const totals = useMemo(() => boardTotals(deals), [deals]);
  const activeDeal = deals.find((d) => d.id === activeId) ?? null;

  function handleDragStart(e: DragStartEvent) {
    setActiveId(Number(e.active.id));
  }

  function handleDragEnd(e: DragEndEvent) {
    setActiveId(null);
    const { active, over } = e;
    if (!over) return;

    const dealId = Number(active.id);
    const moving = deals.find((d) => d.id === dealId);
    if (!moving) return;

    const targetStage = stageOf(over.id, deals);
    if (!targetStage || !OPEN_STAGES.includes(targetStage)) return;

    // Build the target column's order, excluding the moving card, then find
    // where it should land relative to the card it was dropped on.
    const columnDeals = grouped[targetStage].filter((d) => d.id !== dealId);
    let index = columnDeals.length; // default: append (dropped on the column)
    if (typeof over.id === "number" || !String(over.id).startsWith("col-")) {
      const overIndex = columnDeals.findIndex((d) => d.id === Number(over.id));
      if (overIndex !== -1) index = overIndex;
    }

    const newPosition = positionForDrop(columnDeals, index);
    const stageChanged = moving.stage !== targetStage;

    // No-op: same stage, same position slot.
    if (!stageChanged && moving.board_position === newPosition) return;

    const patch: Partial<Deal> = { board_position: newPosition };
    const optimistic: Partial<Deal> = { board_position: newPosition };
    if (stageChanged) {
      patch.stage = targetStage;
      optimistic.stage = targetStage;
      // Mirror the backend rule locally so totals are right immediately:
      // a stage move always takes the new stage's default and clears manual.
      optimistic.probability = DEFAULT_PROBABILITY[targetStage];
      optimistic.probability_is_manual = false;
    }

    const prev = deals;
    setDeals((cur) =>
      cur.map((d) => (d.id === dealId ? { ...d, ...optimistic } : d)),
    );
    moveM.mutate({ id: dealId, patch, prev });
  }

  return (
    <>
      <div className="pagehead">
        <div>
          <h1>Pipeline</h1>
          <p>Open deals by stage. Drag a card to re-stage or reorder.</p>
        </div>
        <div className="head-actions">
          <button className="btn primary" onClick={() => setAddStage("New")}>
            + New deal
          </button>
        </div>
      </div>

      <div className="board-totals">
        <div className="bt">
          <div className="l">Open value</div>
          <div className="v mono" data-testid="board-value">
            {formatUSDWhole(totals.value)}
          </div>
        </div>
        <div className="bt">
          <div className="l">Expected revenue</div>
          <div className="v mono" data-testid="board-expected">
            {formatUSDWhole(totals.expected)}
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="loading">Loading…</div>
      ) : isError ? (
        <div className="errorbox">Couldn't load the pipeline.</div>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
          <div className="board">
            {OPEN_STAGES.map((stage) => (
              <Column
                key={stage}
                stage={stage}
                deals={grouped[stage]}
                onAdd={(s) => setAddStage(s)}
              />
            ))}
          </div>
          <DragOverlay>
            {activeDeal ? <Card deal={activeDeal} /> : null}
          </DragOverlay>
        </DndContext>
      )}

      {addStage && (
        <Modal title={`New deal · ${addStage}`} onClose={() => setAddStage(null)} wide>
          <DealForm
            organizations={orgs as Organization[]}
            contacts={contacts as Contact[]}
            lockedStage={addStage}
            onCancel={() => setAddStage(null)}
            onSubmit={async (d) => {
              await createM.mutateAsync(d);
              setAddStage(null);
            }}
          />
        </Modal>
      )}
    </>
  );
}
