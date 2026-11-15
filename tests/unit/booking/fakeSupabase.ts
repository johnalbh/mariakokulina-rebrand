// Cliente de Supabase falso para los tests: registra cada consulta encadenada (tabla, operación, datos,
// filtros) y responde lo configurado por «tabla.operación». Sin red.
type Op = 'select' | 'insert' | 'upsert' | 'update';
type Result = { data: unknown; error: unknown };

export interface QueryCall {
  table: string;
  op: Op;
  payload?: unknown;
  options?: unknown;
  filters: Record<string, unknown>;
  modifiers: string[];
}

/** Como PostgREST: una lectura sin filas devuelve [], una escritura sin .select() devuelve null. */
const emptyResult = (call: QueryCall): Result => ({ data: call.op === 'select' ? [] : null, error: null });

export function createFakeSupabase() {
  const calls: QueryCall[] = [];
  const responses = new Map<string, Result>();

  function from(table: string) {
    const call: QueryCall = { table, op: 'select', filters: {}, modifiers: [] };
    calls.push(call);
    const write = (op: Op) => (payload: unknown, options?: unknown) => {
      Object.assign(call, { op, payload, options });
      return builder;
    };
    const builder = {
      insert: write('insert'),
      upsert: write('upsert'),
      update: write('update'),
      select: (columns: string) => (call.modifiers.push(`select(${columns})`), builder),
      eq: (column: string, value: unknown) => ((call.filters[column] = value), builder),
      limit: (n: number) => (call.modifiers.push(`limit(${n})`), builder),
      single: () => (call.modifiers.push('single'), builder),
      then: (resolve: (r: Result) => unknown, reject: (e: unknown) => unknown) =>
        Promise.resolve(responses.get(`${table}.${call.op}`) ?? emptyResult(call)).then(resolve, reject),
    };
    return builder;
  }

  return {
    client: { from },
    calls,
    /** Respuesta de `tabla.operación` (p. ej. 'bookings.insert'). */
    respond(key: `${string}.${Op}`, result: Partial<Result>) {
      responses.set(key, { data: null, error: null, ...result });
    },
    reset() {
      calls.length = 0;
      responses.clear();
    },
    callsTo: (table: string, op?: Op) => calls.filter((c) => c.table === table && (!op || c.op === op)),
  };
}
