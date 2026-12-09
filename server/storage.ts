import { FileStorage } from "./file-storage";
import { Pool } from 'pg';
import { PostgresStorage } from './postgres-storage';
import { postgresTestConfig } from './postgres-test-config';
import type { SubmissionStorage } from './submission-storage';
import {staffPilotConfig} from './staff/config';

import {integrationMode} from './integrations/contracts';
const integrations=integrationMode();
const postgres = postgresTestConfig();
const staff = staffPilotConfig();
export const storage: SubmissionStorage = postgres
  ? new PostgresStorage(new Pool({ ...postgres, max: 4, connectionTimeoutMillis: 3000, idleTimeoutMillis: 1000, query_timeout: 5000, statement_timeout: 5000 }),staff?.defaultAssignee,integrations==='fixture')
  : new FileStorage();
