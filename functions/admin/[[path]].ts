import { handleAdmin } from '../../src/server/admin/handle';
import type { NorthstarEnv } from '../../src/server/types';

interface FunctionContext {
  request: Request;
  env: NorthstarEnv;
}

export async function onRequest(context: FunctionContext): Promise<Response> {
  return handleAdmin(context.request, context.env ?? {});
}
