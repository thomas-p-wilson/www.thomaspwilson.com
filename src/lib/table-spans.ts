/**
 * Row spans for one column of a table whose equal neighbouring cells merge
 * into one tall cell. Returns, per row, how many rows the cell starting there
 * covers, or 0 when the row is covered by a cell above it. Blank cells
 * (undefined) merge with each other too.
 */
export function rowSpans(values: readonly (string | undefined)[]): number[] {
  const spans = new Array<number>(values.length).fill(0);
  let start = 0;
  for (let i = 1; i <= values.length; i++) {
    if (i === values.length || values[i] !== values[start]) {
      spans[start] = i - start;
      start = i;
    }
  }
  return spans;
}
