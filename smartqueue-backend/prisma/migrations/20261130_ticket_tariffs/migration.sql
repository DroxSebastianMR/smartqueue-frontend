CREATE TABLE "TicketTariff" (
  "id" INTEGER PRIMARY KEY CHECK ("id" = 1),
  "twoDCents" INTEGER NOT NULL CHECK ("twoDCents" BETWEEN 0 AND 100000),
  "threeDCents" INTEGER NOT NULL CHECK ("threeDCents" BETWEEN 0 AND 100000),
  "infinityCents" INTEGER NOT NULL CHECK ("infinityCents" BETWEEN 0 AND 100000),
  "childPercent" INTEGER NOT NULL CHECK ("childPercent" BETWEEN 0 AND 100),
  "seniorPercent" INTEGER NOT NULL CHECK ("seniorPercent" BETWEEN 0 AND 100)
);
