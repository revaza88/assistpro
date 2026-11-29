import { postgresTestConfig } from "../postgres-test-config";
export function staffPilotConfig(env = process.env) {
  if (!env.STAFF_PILOT_MODE || env.STAFF_PILOT_MODE === "disabled") return null;
  if (env.STAFF_PILOT_MODE !== "local" || !postgresTestConfig(env))
    throw Error("Staff pilot requires isolated PostgreSQL test mode");
  const port = Number(env.PORT),
    secret = env.STAFF_SESSION_SECRET ?? "",
    assignee = env.STAFF_DEFAULT_ASSIGNEE ?? "";
  if (
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535 ||
    !/^[a-f0-9]{64}$/.test(secret) ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      assignee,
    )
  )
    throw Error(
      "Staff pilot requires port, random session secret and explicit test assignee",
    );
  const origin = `http://${env.HOST === "::1" ? "[::1]" : "127.0.0.1"}:${port}`;
  return { origin, secret, defaultAssignee: assignee };
}
