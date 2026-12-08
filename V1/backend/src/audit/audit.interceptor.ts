import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import { AuditService } from './audit.service';

const SECRET = /password|token|secret|hash/i;

function summarize(body: unknown): Record<string, string> | undefined {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return undefined;
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(body as Record<string, unknown>)) {
    if (SECRET.test(key) || key === 'content' || key === 'contentText') continue;
    if (value == null) continue;
    if (typeof value === 'string') out[key] = value.slice(0, 80);
    else if (typeof value === 'number' || typeof value === 'boolean') out[key] = String(value);
    if (Object.keys(out).length >= 8) break;
  }
  return Object.keys(out).length ? out : undefined;
}

function actionFor(method: string, url: string) {
  if (url.includes('/auth/login')) return 'LOGIN';
  if (url.includes('/revise')) return 'REVISE';
  if (method === 'DELETE') return 'DELETE';
  if (method === 'POST') return 'CREATE';
  return 'UPDATE';
}

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(private audit: AuditService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();
    const req = context.switchToHttp().getRequest();
    const method = String(req.method || 'GET');
    if (!['POST', 'PATCH', 'PUT', 'DELETE'].includes(method)) return next.handle();

    const url = String(req.originalUrl || req.url || '').split('?')[0];
    if (url.includes('/dashboard/audit')) return next.handle();

    return next.handle().pipe(
      tap((body) => {
        const record = body && typeof body === 'object' ? (body as Record<string, unknown>) : undefined;
        const nestedUser = record?.user && typeof record.user === 'object' ? (record.user as Record<string, unknown>) : undefined;
        const createdId = typeof record?.id === 'string' ? record.id : undefined;
        const paramId = typeof req.params?.id === 'string' ? req.params.id : undefined;
        const userId =
          req.user?.id ||
          (typeof nestedUser?.id === 'string' ? nestedUser.id : undefined) ||
          (url.includes('/auth/login') ? createdId : undefined);
        const segments = url.replace(/^\/api\/?/, '').split('/').filter(Boolean);
        const summary = summarize(req.body);
        void this.audit.record({
          userId,
          action: actionFor(method, url),
          entity: segments[0] || 'api',
          entityId: (method === 'POST' ? createdId : undefined) || paramId || (typeof nestedUser?.id === 'string' ? nestedUser.id : undefined),
          metadata: {
            path: url,
            ...(summary ? { summary } : {}),
          },
          ipAddress: typeof req.ip === 'string' ? req.ip : undefined,
        });
      }),
    );
  }
}
