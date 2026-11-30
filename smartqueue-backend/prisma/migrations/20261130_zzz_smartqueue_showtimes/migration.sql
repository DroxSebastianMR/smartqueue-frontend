ALTER TABLE "Movie" ADD COLUMN "smartQueueEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Event" ADD COLUMN "showtimeId" TEXT;
CREATE UNIQUE INDEX "Event_showtimeId_key" ON "Event"("showtimeId");
ALTER TABLE "Event" ADD CONSTRAINT "Event_showtimeId_fkey"
    FOREIGN KEY ("showtimeId") REFERENCES "Showtime"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TYPE "TelemetryRequestType" ADD VALUE 'TICKET_QUOTE';
