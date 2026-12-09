import {
  scrypt,
  randomBytes,
  createHash,
  createHmac,
  timingSafeEqual,
} from "node:crypto";
import type { Pool } from "pg";
const options = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const derive = (password: string, salt: string) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(password, salt, 64, options, (error, key) =>
      error ? reject(error) : resolve(key),
    ),
  );
export type StaffUser = {
  id: string;
  email: string;
  displayName: string;
  role: "operator" | "supervisor" | "auditor";
};
export const digest = (value: string) =>
  createHash("sha256").update(value).digest("hex");
export const nonce = () => randomBytes(32).toString("base64url");
export function equal(a: string, b: string) {
  const left = Buffer.from(a),
    right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}
export function csrf(secret: string, scope: string, token: string) {
  return createHmac("sha256", secret)
    .update(scope + ":" + token)
    .digest("base64url");
}
export async function hashPassword(password: string) {
  if (password.length < 24 || password.length > 128)
    throw Error("Use a random test password between 24 and 128 characters");
  const salt = randomBytes(16).toString("hex"),
    key = await derive(password, salt);
  return `scrypt$32768$8$3$${salt}$${key.toString("hex")}`;
}
export async function verifyPassword(password: string, hash?: string) {
  const match = hash?.match(
    /^scrypt\$32768\$8\$3\$([a-f0-9]{32})\$([a-f0-9]{128})$/,
  );
  const salt = match?.[1] ?? "0".repeat(32),
    expected = Buffer.from(match?.[2] ?? "0".repeat(128), "hex");
  const key = await derive(password, salt);
  return !!match && timingSafeEqual(key, expected);
}
function user(row: Record<string, any>): StaffUser {
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    role: row.role,
  };
}
export class StaffAuth {
  constructor(readonly pool: Pool) {}
  async login(email: string, password: string, previousToken?: string) {
    const row = (
      await this.pool.query(
        "SELECT * FROM assist_intake.staff_users WHERE email=$1",
        [email.toLowerCase()],
      )
    ).rows[0];
    const valid = await verifyPassword(password, row?.password_hash);
    if (!valid || !row?.active) return null;
    const token = nonce(),
      client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      // Re-check current account state: disabled identities cannot mint a session.
      const account = (
        await client.query(
          "SELECT active,password_hash FROM assist_intake.staff_users WHERE id=$1",
          [row.id],
        )
      ).rows[0];
      if (!account?.active || account.password_hash !== row.password_hash) {
        await client.query("ROLLBACK");
        return null;
      }
      if (previousToken)
        await client.query(
          "DELETE FROM assist_intake.staff_sessions WHERE token_hash=$1",
          [digest(previousToken)],
        );
      await client.query(
        "DELETE FROM assist_intake.staff_sessions WHERE expires_at<=now()",
      );
      await client.query(
        "INSERT INTO assist_intake.staff_sessions(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '30 minutes')",
        [digest(token), row.id],
      );
      await client.query("COMMIT");
      return { token, user: user(row) };
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }
  async resolve(token: string | undefined) {
    if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
    const row = (
      await this.pool.query(
        `SELECT u.* FROM assist_intake.staff_sessions s JOIN assist_intake.staff_users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>now() AND u.active`,
        [digest(token)],
      )
    ).rows[0];
    return row ? user(row) : null;
  }
  async logout(token: string) {
    await this.pool.query(
      "DELETE FROM assist_intake.staff_sessions WHERE token_hash=$1",
      [digest(token)],
    );
  }
}
