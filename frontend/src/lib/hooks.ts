import { useQueryClient } from "@tanstack/react-query";

/** Invalidate everything that totals/aggregates depend on after a mutation. */
export function useInvalidateAll() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries();
  };
}
