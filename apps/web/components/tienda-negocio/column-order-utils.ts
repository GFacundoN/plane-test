/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// las cuentas del orden de columnas del tablero, aparte para poder probarlas sin react (ver column-order.tsx)

/** ordena las columnas según lo guardado. las que no estaban (un estado nuevo) quedan en su lugar de siempre, al final */
export const sortColumns = <T extends { id: string }>(list: T[], order: string[] | undefined): T[] => {
  if (!order?.length) return list;
  const rank = new Map(order.map((id, index) => [id, index]));
  // el arreglo es nuevo (sale del map), así que ordenarlo en el lugar no toca la lista original
  return (
    list
      .map((item, index) => ({ item, index, rank: rank.get(item.id) ?? order.length + index }))
      // oxlint-disable-next-line unicorn/no-array-sort
      .sort((a, b) => a.rank - b.rank)
      .map(({ item }) => item)
  );
};

/** la lista nueva después de soltar ``moved`` al costado ``edge`` de ``target`` */
export const reorder = (
  ids: string[],
  moved: string,
  target: string,
  edge: "left" | "right" | "top" | "bottom" | null
): string[] => {
  if (moved === target) return ids;
  const rest = ids.filter((id) => id !== moved);
  const at = rest.indexOf(target);
  if (at === -1) return ids;
  rest.splice(edge === "right" ? at + 1 : at, 0, moved);
  return rest;
};
