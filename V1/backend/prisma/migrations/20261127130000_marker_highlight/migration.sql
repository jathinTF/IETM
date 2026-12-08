-- Area highlighted when a part marker is selected (2D rectangle or 3D faces).
ALTER TABLE "MediaMarker" ADD COLUMN IF NOT EXISTS "highlight" JSONB;
