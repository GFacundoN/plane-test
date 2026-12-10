/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// el orden de las columnas del tablero, como en trello: se agarra una columna del encabezado y se suelta en otro lado.
// el orden es de cada persona y queda guardado en el navegador, por proyecto y por cómo se agrupa (estado, prioridad...).
// no cambia nada en plane: los estados siguen siendo los mismos, solo cambia en qué orden se ven

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import { combine } from "@atlaskit/pragmatic-drag-and-drop/combine";
import { draggable, dropTargetForElements } from "@atlaskit/pragmatic-drag-and-drop/element/adapter";
import { attachClosestEdge, extractClosestEdge } from "@atlaskit/pragmatic-drag-and-drop-hitbox/closest-edge";
import type { Edge } from "@atlaskit/pragmatic-drag-and-drop-hitbox/closest-edge";
import { useParams } from "next/navigation";
import { cn } from "@plane/utils";
import { reorder, sortColumns } from "./column-order-utils";

const STORAGE_KEY = "tn-orden-columnas";
/** lo que lleva una columna mientras se arrastra. las tarjetas usan "ISSUE": así cada cosa cae donde corresponde */
export const COLUMN_DRAG_TYPE = "TN_COLUMN";

type TOrders = Record<string, string[]>;

const read = (): TOrders => {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") as TOrders;
  } catch {
    return {};
  }
};

// todo el estado vive acá afuera: mover una columna redibuja solo los tableros, no toda la página
let orders: TOrders | undefined;
const listeners = new Set<() => void>();
const current = () => (orders ??= typeof window === "undefined" ? {} : read());
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const save = (next: TOrders) => {
  orders = next;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // sin lugar en el navegador: el orden dura hasta recargar
  }
  listeners.forEach((listener) => listener());
};

/** el orden guardado para este tablero (proyecto + cómo se agrupa) y cómo cambiarlo */
export const useColumnOrder = <T extends { id: string }>(list: T[] | undefined, groupBy: string | null | undefined) => {
  const { workspaceSlug, projectId } = useParams();
  const scope = `${String(workspaceSlug ?? "")}/${String(projectId ?? "todos")}/${groupBy ?? "ninguno"}`;
  const order = useSyncExternalStore(
    subscribe,
    () => current()[scope],
    () => undefined
  );
  const columns = useMemo(() => (list ? sortColumns(list, order) : list), [list, order]);

  const move = useCallback(
    (moved: string, target: string, edge: Edge | null) => {
      if (!columns) return;
      const next = reorder(
        columns.map((column) => column.id),
        moved,
        target,
        edge
      );
      save({ ...current(), [scope]: next });
    },
    [columns, scope]
  );

  return { columns, move, scope };
};

type TSortableColumnProps = {
  columnId: string;
  /** de qué tablero es: no se puede soltar una columna en el tablero de otro proyecto o de otra agrupación */
  scope: string;
  enabled: boolean;
  onMove: (moved: string, target: string, edge: Edge | null) => void;
  className?: string;
  /** el encabezado: de ahí se agarra la columna */
  header: (handleRef: (element: HTMLDivElement | null) => void) => ReactNode;
  children: ReactNode;
};

/** una columna que se puede arrastrar del encabezado. cada una guarda su propio estado: arrastrar no redibuja las demás */
export function SortableColumn(props: TSortableColumnProps) {
  const { columnId, scope, enabled, onMove, className, header, children } = props;
  const columnRef = useRef<HTMLDivElement | null>(null);
  const [handle, setHandle] = useState<HTMLDivElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [edge, setEdge] = useState<Edge | null>(null);
  // la última función, sin volver a armar el arrastre cada vez que cambia
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;

  useEffect(() => {
    const element = columnRef.current;
    if (!element || !handle || !enabled) return;
    const isColumn = (data: Record<string | symbol, unknown>) => data.type === COLUMN_DRAG_TYPE && data.scope === scope;

    return combine(
      draggable({
        element,
        dragHandle: handle,
        getInitialData: () => ({ type: COLUMN_DRAG_TYPE, id: columnId, scope }),
        onDragStart: () => setDragging(true),
        onDrop: () => setDragging(false),
      }),
      dropTargetForElements({
        element,
        canDrop: ({ source }) => isColumn(source.data) && source.data.id !== columnId,
        getData: ({ input }) =>
          attachClosestEdge(
            { type: COLUMN_DRAG_TYPE, id: columnId },
            { element, input, allowedEdges: ["left", "right"] }
          ),
        // solo se redibuja esta columna, y solo si cambió el costado
        onDrag: ({ self }) => {
          const next = extractClosestEdge(self.data);
          setEdge((before) => (before === next ? before : next));
        },
        onDragLeave: () => setEdge(null),
        onDrop: ({ self, source }) => {
          setEdge(null);
          onMoveRef.current(String(source.data.id), columnId, extractClosestEdge(self.data));
        },
      })
    );
  }, [columnId, scope, enabled, handle]);

  return (
    <div ref={columnRef} className={cn(className, dragging && "opacity-40")} data-tn-columna={columnId}>
      {/* la marca de dónde va a quedar, en el hueco entre columnas */}
      {edge && (
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute top-0 bottom-0 z-10 w-1 rounded-full bg-accent-primary",
            edge === "left" ? "-left-2.5" : "-right-2.5"
          )}
        />
      )}
      {header(setHandle)}
      {children}
    </div>
  );
}
