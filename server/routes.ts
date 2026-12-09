import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
// import { insertContactSchema, insertJobApplicationSchema } from "@shared/schema"; // Removed
import { z } from '../src/shared/validation';
import { logger } from "./utils/logger"; // Added logger import
import { insertContactSchema, insertJobApplicationSchema } from "../src/shared/schemas";
import { config } from './config';
import { registerTestStaff } from './test-staff';
import { registerChat } from './chat/routes';
import { ContactReplayConflict } from './file-storage';
import {registerStaffPilot} from './staff/routes';
import {PostgresStorage} from './postgres-storage';
import {privateConsultant} from './chat/private-pilot';


export async function registerRoutes(app: Express): Promise<Server> {
  const pilot=privateConsultant(storage instanceof PostgresStorage?storage.pool:undefined);
  registerStaffPilot(app,storage,pilot);
  // Individual identities replace the legacy shared-token demo, never coexist.
  const testStaff = process.env.STAFF_PILOT_MODE==='local' ? null : registerTestStaff(app, storage);
  registerChat(app,pilot?{provider:pilot.provider,resolve:pilot.resolve,available:async()=>Boolean((await pilot.ledger.policy())?.enabled)}:{});
  // Health check endpoint with detailed information
  app.get("/health", (req, res) => {
    const memUsage = process.memoryUsage();
    const uptime = process.uptime();
    
    const healthData = {
      status: "ok",
      timestamp: new Date().toISOString(),
      version: process.env.npm_package_version || "1.0.0",
      environment: process.env.NODE_ENV || "development",
      uptime: {
        seconds: Math.floor(uptime),
        human: `${Math.floor(uptime / 3600)}h ${Math.floor((uptime % 3600) / 60)}m ${Math.floor(uptime % 60)}s`
      },
      memory: {
        rss: `${Math.round(memUsage.rss / 1024 / 1024)}MB`,
        heapTotal: `${Math.round(memUsage.heapTotal / 1024 / 1024)}MB`,
        heapUsed: `${Math.round(memUsage.heapUsed / 1024 / 1024)}MB`,
        heapUsedPercent: `${Math.round((memUsage.heapUsed / memUsage.heapTotal) * 100)}%`
      },
      node: {
        version: process.version,
        platform: process.platform,
        arch: process.arch
      },
      features: config.features
    };
    
    logger.debug("Health check requested", { 
      ip: req.ip, 
      userAgent: req.get('User-Agent'),
      memory: healthData.memory
    });
    
    res.status(200).json(healthData);
  });

  // Debug endpoint (development only)
  if (process.env.NODE_ENV === 'development') {
    app.get("/debug/logs", (req, res) => {
      const level = req.query.level as string;
      const logs = logger.getLogs(level as any);
      res.json({
        count: logs.length,
        logs: logs.slice(0, 100) // Last 100 logs
      });
    });
    
    app.get("/debug/config", (req, res) => {
      res.json({
        config: {
          port: process.env.PORT,
          host: process.env.HOST,
          nodeEnv: process.env.NODE_ENV,
          corsOrigin: process.env.CORS_ORIGIN,
          logLevel: process.env.LOG_LEVEL
        },
        env: Object.keys(process.env).filter(key => !key.includes('SECRET') && !key.includes('PASSWORD'))
      });
    });
  }

  // Contact form submission
  app.post("/api/contacts", async (req, res) => {
    if (config.intakeMode !== 'local') { res.status(503).json({ success: false, code: 'INTAKE_DISABLED', message: 'Online intake is not enabled. Contact info@assist.ge.' }); return; }
    try {
      const validatedData = insertContactSchema.parse(req.body);
      const header = req.get('Idempotency-Key');
      const idempotencyKey = header === undefined ? undefined : z.string().uuid().parse(header);
      const contact = await storage.createContact(validatedData, idempotencyKey, testStaff?.assignee);
      
      // Log the contact submission
      logger.info("Contact saved", { id: contact.id });
      const queued=process.env.STAFF_PILOT_MODE==='local'&&app.locals.testIntakeEnabled===true;
      
      res.status(201).json({ 
        success: true, 
        message: queued ? "Saved in the isolated staff queue. Human acceptance and notification delivery are separate checks." : testStaff ? "Saved in isolated test storage. Synthetic staff lookup is available; notification is tested separately." : "Saved in local test storage. Employee delivery is not configured.",
        intake: 'local',
        delivery: queued ? 'isolated_staff_queue' : testStaff ? 'test_lookup_available' : 'not_configured',
        id: contact.id 
      });
    } catch (error) {
      if (error instanceof ContactReplayConflict) {
        res.status(409).json({ success: false, code: 'SUBMISSION_CONFLICT', message: 'Submission key already used for another inquiry.' });
      } else if (error instanceof z.ZodError) {
        res.status(400).json({ 
          success: false, 
          message: "არასწორი მონაცემები", 
          errors: error.issues
        });
      } else {
        logger.error("Error creating contact", { name: error instanceof Error ? error.name : 'UnknownError' });
        res.status(500).json({ 
          success: false, 
          message: "სერვერის შეცდომა" 
        });
      }
    }
  });

  // Job application submission
  app.post("/api/job-applications", async (req, res) => {
    if (config.intakeMode !== 'local') { res.status(503).json({ success: false, code: 'INTAKE_DISABLED', message: 'Online intake is not enabled. Contact info@assist.ge.' }); return; }
    try {
      const validatedData = insertJobApplicationSchema.parse(req.body);
      const application = await storage.createJobApplication(validatedData);
      
      // Log the job application
      logger.info("Job application saved", { id: application.id });
      
      res.status(201).json({ 
        success: true, 
        message: "თქვენი განაცხადი წარმატებით გაიგზავნა",
        id: application.id 
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ 
          success: false, 
          message: "არასწორი მონაცემები", 
          errors: error.issues
        });
      } else {
        logger.error("Error creating job application", { name: error instanceof Error ? error.name : 'UnknownError' });
        res.status(500).json({ 
          success: false, 
          message: "სერვერის შეცდომა" 
        });
      }
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
