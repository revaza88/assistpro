-- Additive, private staff intake qualification; not an external CRM.
ALTER TABLE assist_intake.staff_requests ADD COLUMN client_stage text NOT NULL DEFAULT 'new'
 CHECK(client_stage IN ('new','review','consultation','proposal','won','lost'));
ALTER TABLE assist_intake.staff_events DROP CONSTRAINT staff_events_action_check;
ALTER TABLE assist_intake.staff_events ADD CHECK(action IN ('created','assign','accept','process','complete','plan','qualify'));
