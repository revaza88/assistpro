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
export type StaffAction = "assign" | "accept" | "process" | "complete" | "plan" | "qualify";
export const priorities={normal:'ჩვეულებრივი',high:'მაღალი',urgent:'სასწრაფო'} as const;
export const completionReasons={resolved:'საკითხი დასრულდა',referred:'გადაეცა სპეციალისტს',withdrawn:'მომხმარებელმა გააუქმა',out_of_scope:'მომსახურების ფარგლებს სცდება'} as const;
export const clientStages={new:'ახალი განაცხადი',review:'განხილვა',consultation:'კონსულტაცია',proposal:'შეთავაზება',won:'მიღებული კლიენტი',lost:'უარყოფილი განაცხადი'} as const;
export type ClientStage=keyof typeof clientStages;
export function canQualify(from:ClientStage,to:ClientStage){
 const next:Record<ClientStage,ClientStage[]>={new:['review'],review:['consultation','lost'],consultation:['proposal','lost'],proposal:['won','lost'],won:[],lost:[]};
 return next[from]?.includes(to)??false;
}
export type WorkPlan={stage?:ClientStage;priority?:keyof typeof priorities;dueDate?:string;reason?:keyof typeof completionReasons};
export class StaffWork {
  constructor(readonly pool: Pool) {}
  async list(
    user: StaffUser,
    options: { id?: number; status?: string; before?: number; priority?:string; assignee?:string; attention?:'overdue'|'unaccepted' } = {},
  ) {
    return (
      await this.pool.query(
        `SELECT c.id,c.created_at,c.payload->>'message' AS summary,c.payload->'services' AS services,q.status,q.client_stage,q.version,q.priority,q.due_date::text,q.completion_reason,u.display_name AS assignee
  FROM assist_intake.staff_requests q JOIN assist_intake.contacts c ON c.id=q.request_id JOIN assist_intake.staff_users u ON u.id=q.assignee
  WHERE ($1::text<>'operator' OR q.assignee=$2::uuid) AND ($3::integer IS NULL OR c.id=$3) AND ($4::text IS NULL OR q.status=$4) AND ($5::integer IS NULL OR c.id<$5) AND ($6::text IS NULL OR q.priority=$6) AND ($7::uuid IS NULL OR q.assignee=$7) AND ($8::text IS NULL OR ($8='overdue' AND q.status<>'done' AND q.due_date<(now() AT TIME ZONE 'Asia/Tbilisi')::date) OR ($8='unaccepted' AND q.status='new' AND c.created_at<now()-interval '24 hours')) ORDER BY c.id DESC LIMIT 25`,
        [
          user.role,
          user.id,
          options.id ?? null,
          options.status ?? null,
          options.before ?? null,
          options.priority ?? null,
          options.assignee ?? null,
          options.attention ?? null,
        ],
      )
    ).rows;
  }
  async detail(user: StaffUser, id: number) {
    const row = (
      await this.pool.query(
        `SELECT c.id,c.created_at,c.payload,c.demo_estimate,q.status,q.client_stage,q.version,q.accepted_at,q.updated_at,q.priority,q.due_date::text,q.completion_reason,q.assignee,u.display_name AS assignee_name
   FROM assist_intake.staff_requests q JOIN assist_intake.contacts c ON c.id=q.request_id JOIN assist_intake.staff_users u ON u.id=q.assignee
   WHERE c.id=$1 AND ($2::text<>'operator' OR q.assignee=$3::uuid)`,
        [id, user.role, user.id],
      )
    ).rows[0];
    if (!row) throw new StaffFault(404, "განაცხადი ვერ მოიძებნა");
    const history = (
      await this.pool.query(
        `SELECT e.version,e.action,e.from_status,e.to_status,e.at,e.details,coalesce(u.display_name,'სისტემა') AS actor,a.display_name AS assignee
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
    plan:WorkPlan={},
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
          "SELECT *,due_date::text AS due_day FROM assist_intake.staff_requests WHERE request_id=$1 FOR UPDATE",
          [id],
        )
      ).rows[0];
      if (!q || (user.role === "operator" && q.assignee !== user.id))
        throw new StaffFault(404, "განაცხადი ვერ მოიძებნა");
      if (
        action === "assign" || action === "plan"
          ? user.role !== "supervisor"
          : user.role !== "operator"
      )
        throw new StaffFault(403, "თქვენი როლი ამ მოქმედებას არ უშვებს");
      if(action==='qualify') {
        if(!plan.stage || !Object.hasOwn(clientStages,plan.stage))throw new StaffFault(400,'აირჩიეთ კლიენტის ეტაპი');
        if(q.client_stage===plan.stage){await client.query('COMMIT');return {replayed:true};}
        if(!['accepted','processing'].includes(q.status)||!canQualify(q.client_stage,plan.stage))throw new StaffFault(409,'ჯერ შეასრულეთ წინა ეტაპი; დასრულებული შედეგი უცვლელია');
      } else if(action==='plan') {
        if(!plan.priority || !Object.hasOwn(priorities,plan.priority) || (plan.dueDate && (plan.dueDate<'2000-01-01'||plan.dueDate>'2100-12-31'||!/^\d{4}-\d{2}-\d{2}$/.test(plan.dueDate) || !Number.isFinite(Date.parse(plan.dueDate)) || new Date(plan.dueDate).toISOString().slice(0,10)!==plan.dueDate))) throw new StaffFault(400,'შეამოწმეთ პრიორიტეტი და ვადა');
        if(q.status==='done') throw new StaffFault(409,'დასრულებული ჩანაწერის გეგმა უცვლელია');
        const oldDate=q.due_day??'';
        if(q.priority===plan.priority && oldDate===(plan.dueDate??'')){await client.query('COMMIT');return {replayed:true};}
      } else if (action !== "assign") {
        const prior = (
          await client.query(
            "SELECT 1 FROM assist_intake.staff_events WHERE request_id=$1 AND actor=$2 AND action=$3",
            [id, user.id, action],
          )
        ).rowCount;
        if (prior) {
          if(action==='complete' && q.completion_reason!==plan.reason) throw new StaffFault(409,'დასრულების მიზეზი უკვე შენახულია');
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
      if(action==='complete' && (!plan.reason || !Object.hasOwn(completionReasons,plan.reason))) throw new StaffFault(400,'აირჩიეთ დასრულების მიზეზი');
      if(action==='plan'||action==='qualify') {
        // Metadata changes keep the status and assignee unchanged.
      } else if (action === "assign") {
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
        `WITH stamp AS (SELECT clock_timestamp() AS t) UPDATE assist_intake.staff_requests SET status=$2,assignee=$3,version=version+1,updated_at=stamp.t,accepted_at=CASE WHEN $4='accept' THEN stamp.t ELSE accepted_at END,priority=CASE WHEN $4='plan' THEN $5 ELSE priority END,due_date=CASE WHEN $4='plan' THEN $6::date ELSE due_date END,completion_reason=CASE WHEN $4='complete' THEN $7 ELSE completion_reason END,client_stage=CASE WHEN $4='qualify' THEN $8 ELSE client_stage END FROM stamp WHERE request_id=$1`,
        [id, status, nextAssignee, action,plan.priority??null,plan.dueDate||null,plan.reason??null,plan.stage??null],
      );
      await client.query(
        `INSERT INTO assist_intake.staff_events(request_id,version,actor,action,from_status,to_status,assignee,at,details)
    SELECT request_id,version,$2,$3,$4,status,assignee,updated_at,$5::jsonb FROM assist_intake.staff_requests WHERE request_id=$1`,
        [id, user.id, action, q.status,JSON.stringify(action==='qualify'?{fromStage:q.client_stage,toStage:plan.stage}:action==='plan'?{priority:plan.priority,dueDate:plan.dueDate||null}:action==='complete'?{reason:plan.reason}:{})],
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
  async analytics(user:StaffUser) {
    return (await this.pool.query(`SELECT count(*)::int AS total,count(*) FILTER(WHERE q.status='new')::int AS new,count(*) FILTER(WHERE q.status='accepted')::int AS accepted,count(*) FILTER(WHERE q.status='processing')::int AS processing,count(*) FILTER(WHERE q.status='done')::int AS done,count(*) FILTER(WHERE q.status<>'done')::int AS backlog,count(*) FILTER(WHERE q.status='new' AND c.created_at<now()-interval '24 hours')::int AS unaccepted24h,count(*) FILTER(WHERE q.status<>'done' AND q.due_date<(now() AT TIME ZONE 'Asia/Tbilisi')::date)::int AS overdue,count(*) FILTER(WHERE q.priority='urgent' AND q.status<>'done')::int AS urgent,count(*) FILTER(WHERE q.client_stage='won')::int AS won,count(*) FILTER(WHERE q.client_stage='lost')::int AS lost,round(100.0*count(*) FILTER(WHERE q.client_stage='won')/nullif(count(*) FILTER(WHERE q.client_stage IN('won','lost')),0),1)::float8 AS decision_conversion,
    round((avg(extract(epoch FROM(q.accepted_at-c.created_at))/60) FILTER(WHERE q.accepted_at IS NOT NULL))::numeric,1)::float8 AS acceptance_minutes,
    round((avg(extract(epoch FROM(q.updated_at-c.created_at))/60) FILTER(WHERE q.status='done'))::numeric,1)::float8 AS completion_minutes
    FROM assist_intake.staff_requests q JOIN assist_intake.contacts c ON c.id=q.request_id WHERE ($1::text<>'operator' OR q.assignee=$2::uuid)`,[user.role,user.id])).rows[0];
  }
  async overview(user:StaffUser){
    if(user.role!=='supervisor')return [];
    return (await this.pool.query(`SELECT u.id,u.display_name,count(q.request_id)::int AS total,count(q.request_id) FILTER(WHERE q.status<>'done')::int AS backlog,count(q.request_id) FILTER(WHERE q.status='done')::int AS done FROM assist_intake.staff_users u LEFT JOIN assist_intake.staff_requests q ON q.assignee=u.id WHERE u.role='operator' AND u.active GROUP BY u.id,u.display_name ORDER BY u.display_name`)).rows;
  }
}
