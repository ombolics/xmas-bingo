/** A saját link kulcsa a # után van, így a böngésző nem küldi el egyetlen szervernek sem. */
export const saveLink = (key: string) => `${location.origin}${location.pathname}#k=${key}`;

/** Kiolvassa a kulcsot, és rögtön leveszi a címsorból, hogy véletlenül se terjedjen tovább. */
export function takeLinkKey(): string | null {
  const key = /^#k=([0-9a-f]{32})$/.exec(location.hash)?.[1] ?? null;
  if (key) history.replaceState(null, '', location.pathname + location.search);
  return key;
}
