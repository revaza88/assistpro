import { writeFile } from "node:fs/promises";
import path from "node:path";
export async function interactiveDemo({
  app,
  users,
  id,
  pool,
  dir,
  seconds = 1800,
}) {
  if (!Number.isInteger(seconds) || seconds < 1 || seconds > 1800)
    throw Error("Demo duration must be 1..1800 seconds");
  const accessFile = path.join(dir, "demo-access.private.json");
  await writeFile(
    accessFile,
    JSON.stringify(
      {
        origin: app.origin,
        requestId: id,
        expiresInSeconds: seconds,
        syntheticOnly: true,
        accounts: users,
      },
      null,
      2,
    ),
    { mode: 0o600, flag: "wx" },
  );
  await writeFile(
    path.join(dir, "human-review.json"),
    JSON.stringify(
      {
        requestId: id,
        environment: app.origin,
        syntheticOnly: true,
        humanAssessment: "pending",
        employee: {
          minutes: null,
          found: null,
          accepted: null,
          processed: null,
          completed: null,
          notes: "",
        },
        supervisor: {
          minutes: null,
          assigned: null,
          historyChecked: null,
          notes: "",
        },
        evaluatedAt: null,
      },
      null,
      2,
    ),
    { mode: 0o600, flag: "wx" },
  );
  console.log(
    JSON.stringify({
      demoReady: true,
      origin: app.origin,
      guide: app.origin + "/staff/demo?id=" + id,
      requestId: id,
      accessFile,
      humanAssessment: "pending",
      seconds,
      stop: "Ctrl+C; fixture removed after timeout",
    }),
  );
  let finish;
  const stopped = new Promise((resolve) => {
    finish = resolve;
  });
  const stop = () => finish("operator-stop");
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  const timer = setTimeout(() => finish("timeout"), seconds * 1000);
  let reason;
  try {
    reason = await stopped;
  } finally {
    clearTimeout(timer);
    process.off("SIGINT", stop);
    process.off("SIGTERM", stop);
  }
  const state = (
    await pool.query(
      "SELECT status,version FROM assist_intake.staff_requests WHERE request_id=$1",
      [id],
    )
  ).rows[0];
  return {
    interactiveDemo: true,
    requestId: id,
    syntheticOnly: true,
    reason,
    status: state.status,
    version: state.version,
    humanAssessment: "pending; complete human-review.json separately",
    externalNotifications: 0,
  };
}
