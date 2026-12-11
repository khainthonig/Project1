-- AlterTable
ALTER TABLE "Place" ADD COLUMN     "openingSlots" TEXT,
ADD COLUMN     "phone" TEXT;

-- CreateTable
CREATE TABLE "PlaceBranch" (
    "id" TEXT NOT NULL,
    "placeId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "district" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "phone" TEXT,
    "openTime" TEXT,
    "closeTime" TEXT,
    "openingSlots" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlaceBranch_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PlaceBranch_placeId_idx" ON "PlaceBranch"("placeId");

-- CreateIndex
CREATE INDEX "PlaceBranch_district_idx" ON "PlaceBranch"("district");

-- AddForeignKey
ALTER TABLE "PlaceBranch" ADD CONSTRAINT "PlaceBranch_placeId_fkey" FOREIGN KEY ("placeId") REFERENCES "Place"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Backfill existing places as primary branch
INSERT INTO "PlaceBranch" (
    "id",
    "placeId",
    "name",
    "district",
    "address",
    "latitude",
    "longitude",
    "phone",
    "openTime",
    "closeTime",
    "openingSlots",
    "sortOrder",
    "updatedAt"
)
SELECT
    'br_' || "id",
    "id",
    'Cơ sở chính',
    "district",
    "address",
    "latitude",
    "longitude",
    "phone",
    "openTime",
    "closeTime",
    "openingSlots",
    0,
    CURRENT_TIMESTAMP
FROM "Place"
ON CONFLICT ("id") DO NOTHING;
