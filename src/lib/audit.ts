import "server-only";
import { db } from "./db";
import { clientIp, getUser } from "./auth";

export async function audit(action: string, entity: string, entityId?: string | null, details?: object, actor?: { id: string; name: string }) {
  const user = actor ?? (await getUser());
  await db.auditLog.create({
    data: {
      userId: user?.id, userName: user?.name ?? "anonymous", action, entity, entityId,
      details: details ? JSON.parse(JSON.stringify(details, (k, v) => (/password|hash|token/i.test(k) ? "[hidden]" : v))) : undefined,
      ip: await clientIp(),
    },
  });
}
