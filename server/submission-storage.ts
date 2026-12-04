import type { Contact, InsertContact, JobApplication, InsertJobApplication } from '../src/shared/types';
export type TestAcceptance = { requestId: number; actor: string; acceptedAt: Date };

// Both adapters preserve the existing routes and receipt contract.
export interface SubmissionStorage {
  createContact(input: InsertContact, key?: string, testAssignee?: string): Promise<Contact>;
  getAllContacts(): Promise<Contact[]>;
  getTestContact(id: number, assignee: string): Promise<Contact | undefined>;
  recordTestNotification(id: number, assignee: string, success: boolean): Promise<Contact>;
  createJobApplication(input: InsertJobApplication): Promise<JobApplication>;
  getAllJobApplications(): Promise<JobApplication[]>;
  listTestContacts?(assignee: string, before?: number): Promise<Contact[]>;
  getTestAcceptance?(id: number, assignee: string): Promise<TestAcceptance | undefined>;
  acceptTestContact?(id: number, assignee: string): Promise<TestAcceptance | undefined>;
}
