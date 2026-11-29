import { Pool } from "pg";
import { hashPassword } from "../server/staff/auth";
import { isolatedDatabaseUrl } from "../server/postgres-test-config";
export type SyntheticStaff = {
  id: string;
  email: string;
  displayName: string;
  role: "operator" | "supervisor" | "auditor";
  password: string;
};
export async function seedSyntheticStaff(url: string, users: SyntheticStaff[]) {
  for (const u of users)
    if (
      !/^[0-9a-f-]{36}$/.test(u.id) ||
      !u.email.endsWith(".invalid") ||
      u.email !== u.email.toLowerCase() ||
      !["operator", "supervisor", "auditor"].includes(u.role) ||
      u.displayName.length > 80 ||
      !u.displayName
    )
      throw Error("Only explicit synthetic staff fixtures may be seeded");
  const pool = new Pool({ connectionString: isolatedDatabaseUrl(url) }),
    client = await pool.connect();
  try {
    await client.query("BEGIN");
    for (const u of users) {
      await client.query(
        "INSERT INTO assist_intake.staff_users(id,email,display_name,role,password_hash) VALUES($1,$2,$3,$4,$5)",
        [u.id, u.email, u.displayName, u.role, await hashPassword(u.password)],
      );
    }
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
    await pool.end();
  }
}
export async function grantStaffTest(url: string, role: string) {
  if (!/^assist_test_[a-z0-9_]+$/.test(role))
    throw Error("Only an isolated runtime role is permitted");
  const pool = new Pool({ connectionString: isolatedDatabaseUrl(url) });
  try {
    await pool.query(`GRANT USAGE ON SCHEMA assist_intake TO ${role};
 GRANT SELECT ON assist_intake.staff_users,assist_intake.staff_sessions,assist_intake.staff_requests,assist_intake.staff_events TO ${role};
 GRANT INSERT(token_hash,user_id,expires_at),DELETE ON assist_intake.staff_sessions TO ${role};
 GRANT INSERT(request_id,assignee) ON assist_intake.staff_requests TO ${role};
 GRANT UPDATE(assignee,status,version,accepted_at,updated_at) ON assist_intake.staff_requests TO ${role};
 GRANT INSERT(request_id,version,actor,action,from_status,to_status,assignee,at) ON assist_intake.staff_events TO ${role};
 GRANT USAGE,SELECT ON SEQUENCE assist_intake.staff_events_id_seq TO ${role};`);
  } finally {
    await pool.end();
  }
}
