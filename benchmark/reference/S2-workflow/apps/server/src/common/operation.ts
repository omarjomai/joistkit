// Binds a controller method to an entry of the shared operation list, so routes, status codes and
// permissions cannot drift from the OpenAPI document the web client is generated from.
import { api, type Operation, type OperationId } from '@app/contracts';
import { applyDecorators, HttpCode, RequestMapping, RequestMethod, SetMetadata } from '@nestjs/common';

export const OPERATION = 'app:operation';
export const PUBLIC_ROUTE = 'app:public';

const METHODS = { get: RequestMethod.GET, post: RequestMethod.POST, patch: RequestMethod.PATCH, delete: RequestMethod.DELETE };

export function Op(id: OperationId): MethodDecorator {
  const op: Operation = api[id];
  const status = !op.response ? 204 : op.method === 'post' ? 201 : 200;
  return applyDecorators(
    RequestMapping({ path: op.path.replace(/\{(\w+)\}/g, ':$1'), method: METHODS[op.method] }),
    HttpCode(status),
    SetMetadata(OPERATION, op),
  );
}

/** For the few routes outside the API list (health check). */
export const PublicRoute = (): MethodDecorator => SetMetadata(PUBLIC_ROUTE, true);
