CREATE TABLE "CustomTicketCategory" (
  "id" TEXT PRIMARY KEY,
  "label" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "percent" INTEGER NOT NULL CHECK ("percent" BETWEEN 0 AND 100),
  "formats" "ProjectionFormat"[] NOT NULL,
  "enabled" BOOLEAN NOT NULL DEFAULT true
);

CREATE UNIQUE INDEX "CustomTicketCategory_label_normalized_key"
  ON "CustomTicketCategory" (lower("label"));
