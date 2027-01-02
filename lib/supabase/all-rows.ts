// Supabase hands back at most 1,000 rows per request, without saying it cut
// anything off. This asks for the rest.

const PAGE = 1000;
const CEILING = 100_000;

type Page<T> = { data: T[] | null; error: unknown; count: number | null };

/** `page` must select with { count: "exact" } and order rows the same way every time. */
export async function allRows<T>(page: (from: number, to: number) => PromiseLike<Page<T>>) {
  const rows: T[] = [];
  while (rows.length < CEILING) {
    const { data, error, count } = await page(rows.length, rows.length + PAGE - 1);
    if (error) return { data: null, error };
    rows.push(...(data ?? []));
    if (!data?.length || rows.length >= (count ?? 0)) break;
  }
  return { data: rows, error: null };
}
