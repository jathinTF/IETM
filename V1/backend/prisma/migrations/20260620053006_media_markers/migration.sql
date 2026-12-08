-- CreateTable
CREATE TABLE "MediaMarker" (
    "id" TEXT NOT NULL,
    "mediaId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "x" DOUBLE PRECISION,
    "y" DOUBLE PRECISION,
    "position3d" TEXT,
    "normal3d" TEXT,
    "partId" TEXT,
    "title" TEXT,
    "description" TEXT,
    "orderIndex" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MediaMarker_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MediaMarker_mediaId_idx" ON "MediaMarker"("mediaId");

-- CreateIndex
CREATE INDEX "MediaMarker_partId_idx" ON "MediaMarker"("partId");

-- AddForeignKey
ALTER TABLE "MediaMarker" ADD CONSTRAINT "MediaMarker_mediaId_fkey" FOREIGN KEY ("mediaId") REFERENCES "MediaAsset"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MediaMarker" ADD CONSTRAINT "MediaMarker_partId_fkey" FOREIGN KEY ("partId") REFERENCES "Part"("id") ON DELETE SET NULL ON UPDATE CASCADE;
