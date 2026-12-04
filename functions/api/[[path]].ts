import { handleApi } from '../../src/server/api';
import type { NorthstarEnv } from '../../src/server/types';

interface FunctionContext {
  request: Request;
  env: NorthstarEnv;
}

export async function onRequest(context: FunctionContext): Promise<Response> {
  return handleApi(context.request, context.env ?? {});
}
