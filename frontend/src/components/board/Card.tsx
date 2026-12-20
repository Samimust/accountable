import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useNavigate } from "react-router-dom";
import type { Deal } from "../../lib/types";
import { formatUSDWhole } from "../../lib/money";
import { LateTag } from "../Badge";

export function Card({ deal }: { deal: Deal }) {
  const navigate = useNavigate();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: deal.id,
    data: { stage: deal.stage },
  });

  const style = {
    transform: CSS.Translate.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`card${deal.is_late ? " late" : ""}${isDragging ? " dragging" : ""}`}
      {...attributes}
      {...listeners}
      data-testid={`deal-card-${deal.id}`}
      onDoubleClick={() => navigate(`/deals/${deal.id}`)}
    >
      {deal.is_late && (
        <div className="latetag">
          <LateTag />
        </div>
      )}
      <div className="cn">{deal.name}</div>
      <div className="cr">
        <span className="cv mono">{formatUSDWhole(deal.value)}</span>
        <span className="cp">{deal.probability}%</span>
      </div>
    </div>
  );
}
