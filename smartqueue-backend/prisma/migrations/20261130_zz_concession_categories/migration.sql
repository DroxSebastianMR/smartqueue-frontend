BEGIN;

CREATE TABLE "ConcessionProductCategory" (
    "code" TEXT PRIMARY KEY,
    "name" TEXT NOT NULL UNIQUE
);

INSERT INTO "ConcessionProductCategory" ("code", "name") VALUES
    ('COMBO', 'Combos'), ('POPCORN', 'Canchita'), ('BEVERAGE', 'Bebidas'),
    ('SNACK', 'Snacks'), ('CANDY', 'Dulces');

ALTER TABLE "ConcessionProduct" ALTER COLUMN "category" TYPE TEXT USING "category"::text;
ALTER TABLE "ConcessionProduct" ADD CONSTRAINT "ConcessionProduct_category_fkey"
    FOREIGN KEY ("category") REFERENCES "ConcessionProductCategory"("code") ON DELETE RESTRICT ON UPDATE CASCADE;
DROP TYPE "ConcessionCategory";

COMMIT;
