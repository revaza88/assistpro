import type { Pool } from "pg";
import type { StaffUser } from "./auth";
export class StaffFault extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}
export type StaffAction = "assign" | "accept" | "process" | "complete";
export class StaffWork {
  constructor(readonly pool: Pool) {}
  async list(
    user: StaffUser,
    options: { id?: number; status?: string; before?: number } = {},
  ) {
    return (
      await this.pool.query(
        `SELECT c.id,c.created_at,c.payload->>'message' AS summary,c.payload->'services' AS services,q.status,q.version,u.display_name AS assignee
  FROM assist_intake.staff_requests q JOIN assist_intake.contacts c ON c.id=q.request_id JOIN assist_intake.staff_users u ON u.id=q.assignee
  WHERE ($1::text<>'operator' OR q.assignee=$2::uuid) AND ($3::integer IS NULL OR c.id=$3) AND ($4::text IS NULL OR q.status=$4) AND ($5::integer IS NULL OR c.id<$5) ORDER BY c.id DESC LIMIT 25`,
        [
          user.role,
          user.id,
          options.id ?? null,
          options.status ?? null,
          options.before ?? null,
        ],
      )
    ).rows;
  }
  async detail(user: StaffUser, id: number) {
    const row = (
      await this.pool.query(
        `SELECT c.id,c.created_at,c.payload,c.demo_estimate,q.status,q.version,q.accepted_at,q.updated_at,q.assignee,u.display_name AS assignee_name
   FROM assist_intake.staff_requests q JOIN assist_intake.contacts c ON c.id=q.request_id JOIN assist_intake.staff_users u ON u.id=q.assignee
   WHERE c.id=$1 AND ($2::text<>'operator' OR q.assignee=$3::uuid)`,
        [id, user.role, user.id],
      )
    ).rows[0];
    if (!row) throw new StaffFault(404, "განაცხადი ვერ მოიძებნა");
    const history = (
      await this.pool.query(
        `SELECT e.version,e.action,e.from_status,e.to_status,e.at,coalesce(u.display_name,'სისტემა') AS actor,a.display_name AS assignee
    FROM assist_intake.staff_events e LEFT JOIN assist_intake.staff_users u ON u.id=e.actor JOIN assist_intake.staff_users a ON a.id=e.assignee WHERE e.request_id=$1 ORDER BY e.version`,
        [id],
      )
    ).rows;
    const operators =
      user.role === "supervisor"
        ? (
            await this.pool.query(
              "SELECT id,display_name FROM assist_intake.staff_users WHERE active AND role='operator' ORDER BY display_name",
            )
          ).rows
        : [];
    return { ...row, history, operators };
  }
  async act(
    user: StaffUser,
    id: number,
    action: StaffAction,
    version: number,
    assignee?: string,
  ) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const identity = (
        await client.query(
          "SELECT role,active FROM assist_intake.staff_users WHERE id=$1",
          [user.id],
        )
      ).rows[0];
      if (!identity?.active || identity.role !== user.role)
        throw new StaffFault(403, "წვდომა შეზღუდულია");
      const q = (
        await client.query(
          "SELECT * FROM assist_intake.staff_requests WHERE request_id=$1 FOR UPDATE",
          [id],
        )
      ).rows[0];
      if (!q || (user.role === "operator" && q.assignee !== user.id))
        throw new StaffFault(404, "განაცხადი ვერ მოიძებნა");
      if (
        action === "assign"
          ? user.role !== "supervisor"
          : user.role !== "operator"
      )
        throw new StaffFault(403, "თქვენი როლი ამ მოქმედებას არ უშვებს");
      if (action !== "assign") {
        const prior = (
          await client.query(
            "SELECT 1 FROM assist_intake.staff_events WHERE request_id=$1 AND actor=$2 AND action=$3",
            [id, user.id, action],
          )
        ).rowCount;
        if (prior) {
          await client.query("COMMIT");
          return { replayed: true };
        }
      } else if (assignee === q.assignee) {
        await client.query("COMMIT");
        return { replayed: true };
      }
      if (q.version !== version)
        throw new StaffFault(
          409,
          "ჩანაწერი შეიცვალა. განაახლეთ გვერდი და ხელახლა შეამოწმეთ.",
        );
      const target = {
        accept: ["new", "accepted"],
        process: ["accepted", "processing"],
        complete: ["processing", "done"],
      } as const;
      let status = q.status,
        nextAssignee = q.assignee;
      if (action === "assign") {
        if (q.status !== "new")
          throw new StaffFault(
            409,
            "პასუხისმგებლის შეცვლა მიღებამდეა შესაძლებელი",
          );
        if (
          !assignee ||
          (
            await client.query(
              "SELECT id FROM assist_intake.staff_users WHERE id=$1 AND active AND role='operator'",
              [assignee],
            )
          ).rowCount !== 1
        )
          throw new StaffFault(400, "აირჩიეთ მოქმედი ოპერატორი");
        nextAssignee = assignee;
      } else {
        if (q.status !== target[action][0])
          throw new StaffFault(409, "ჯერ შეასრულეთ წინა ეტაპი");
        status = target[action][1];
      }
      await client.query(
        `WITH stamp AS (SELECT clock_timestamp() AS t) UPDATE assist_intake.staff_requests SET status=$2,assignee=$3,version=version+1,updated_at=stamp.t,accepted_at=CASE WHEN $4='accept' THEN stamp.t ELSE accepted_at END FROM stamp WHERE request_id=$1`,
        [id, status, nextAssignee, action],
      );
      await client.query(
        `INSERT INTO assist_intake.staff_events(request_id,version,actor,action,from_status,to_status,assignee,at)
    SELECT request_id,version,$2,$3,$4,status,assignee,updated_at FROM assist_intake.staff_requests WHERE request_id=$1`,
        [id, user.id, action, q.status],
      );
      await client.query("COMMIT");
      return { replayed: false };
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }
}
