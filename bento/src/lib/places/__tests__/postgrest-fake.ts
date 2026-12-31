/** A stand-in for PostgREST's table reads, for the place-search contract
 *  (`name-search.contract.test.ts`). It answers the calls the Supabase
 *  store makes the way the API does: `eq` and `in` filters, `or` with
 *  `id.eq` and `name.ilike` (the store's query before the shared rules),
 *  a row cap per response, the count when asked, `range` and `limit`, rows
 *  in table order unless ordered. `ilike` is PostgreSQL's: `%` any run,
 *  `_` any one character, case folded, accents and punctuation kept.
 *
 *  With the shared rules the store asks the database only for rows by city
 *  or id and matches names in code, so nothing here decides a match: the
 *  `or` support exists so the same contract shows the old query's misses. */
import type { SupabaseClient } from "@supabase/supabase-js";

type Row = Record<string, unknown>;
type Filter = (r: Row) => boolean;

function ilike(pattern: string): RegExp {
  let re = "";
  for (const ch of pattern) re += ch === "%" ? ".*" : ch === "_" ? "." : ch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`^${re}$`, "isu");
}

/** One `or` term: `column.op.value`, only the two the old query used. */
function orTerm(term: string): Filter {
  const [column, op, ...rest] = term.split(".");
  const value = rest.join(".");
  if (op === "eq") return (r) => String(r[column]) === value;
  if (op === "ilike") {
    const re = ilike(value);
    return (r) => typeof r[column] === "string" && re.test(r[column] as string);
  }
  throw new Error(`fake PostgREST: no ${op} in or()`);
}

export function postgrestFake(tables: Record<string, Row[]>, cap = 1000) {
  const from = (table: string) => {
    const filters: Filter[] = [];
    let count: string | undefined;
    let ordered: string | undefined;
    let limit = Infinity;
    const rows = () => {
      const out = (tables[table] ?? []).filter((r) => filters.every((f) => f(r)));
      if (ordered) out.sort((a, b) => (String(a[ordered!]) < String(b[ordered!]) ? -1 : String(a[ordered!]) > String(b[ordered!]) ? 1 : 0));
      return out;
    };
    const answer = (a: number, b: number) => {
      const all = rows();
      return { data: structuredClone(all.slice(a, Math.min(b + 1, a + cap, a + limit))), error: null, count: count === "exact" ? all.length : null };
    };
    const query = {
      select: (_columns?: string, o?: { count?: string }) => ((count = o?.count), query),
      eq: (column: string, value: unknown) => (filters.push((r) => r[column] === value), query),
      in: (column: string, values: unknown[]) => (filters.push((r) => values.includes(r[column])), query),
      or: (terms: string) => {
        const any = terms.split(",").map(orTerm);
        filters.push((r) => any.some((f) => f(r)));
        return query;
      },
      order: (column: string) => ((ordered = column), query),
      limit: (n: number) => ((limit = n), query),
      range: async (a: number, b: number) => answer(a, b),
      then: <T>(resolve: (v: ReturnType<typeof answer>) => T, reject?: (e: unknown) => T) => Promise.resolve(answer(0, Infinity)).then(resolve, reject),
    };
    return query;
  };
  return { from } as unknown as SupabaseClient;
}
