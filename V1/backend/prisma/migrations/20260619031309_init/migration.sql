-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMIN', 'AUTHOR', 'REVIEWER', 'VIEWER');

-- CreateEnum
CREATE TYPE "PublicationStatus" AS ENUM ('DRAFT', 'IN_REVIEW', 'APPROVED', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "SecurityClass" AS ENUM ('UNCLASSIFIED', 'RESTRICTED', 'CONFIDENTIAL', 'SECRET');

-- CreateEnum
CREATE TYPE "DataModuleType" AS ENUM ('DESCRIPTIVE', 'PROCEDURAL', 'FAULT', 'IPC', 'WIRING', 'PROCESS', 'CHECKLIST', 'CONTAINER');

-- CreateEnum
CREATE TYPE "DataModuleStatus" AS ENUM ('DRAFT', 'IN_REVIEW', 'APPROVED', 'PUBLISHED');

-- CreateEnum
CREATE TYPE "MediaType" AS ENUM ('IMAGE', 'VIDEO', 'AUDIO', 'MODEL3D', 'PDF', 'OTHER');

-- CreateEnum
CREATE TYPE "FaultStepKind" AS ENUM ('QUESTION', 'ACTION', 'CAUSE', 'END');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'VIEWER',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastLoginAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Publication" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "modelIdent" TEXT,
    "issueNumber" TEXT NOT NULL DEFAULT '001',
    "issueDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "language" TEXT NOT NULL DEFAULT 'en-US',
    "status" "PublicationStatus" NOT NULL DEFAULT 'DRAFT',
    "security" "SecurityClass" NOT NULL DEFAULT 'UNCLASSIFIED',
    "applicability" TEXT,
    "thumbnailUrl" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Publication_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DataModule" (
    "id" TEXT NOT NULL,
    "dmc" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "type" "DataModuleType" NOT NULL DEFAULT 'DESCRIPTIVE',
    "status" "DataModuleStatus" NOT NULL DEFAULT 'DRAFT',
    "security" "SecurityClass" NOT NULL DEFAULT 'UNCLASSIFIED',
    "applicability" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "issueNumber" TEXT NOT NULL DEFAULT '001',
    "content" JSONB,
    "contentText" TEXT NOT NULL DEFAULT '',
    "publicationId" TEXT NOT NULL,
    "parentId" TEXT,
    "orderIndex" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DataModule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DataModuleVersion" (
    "id" TEXT NOT NULL,
    "dataModuleId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "content" JSONB,
    "contentText" TEXT NOT NULL DEFAULT '',
    "changeReason" TEXT,
    "changedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DataModuleVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CrossReference" (
    "id" TEXT NOT NULL,
    "fromId" TEXT NOT NULL,
    "toId" TEXT NOT NULL,
    "label" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CrossReference_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MediaAsset" (
    "id" TEXT NOT NULL,
    "filename" TEXT NOT NULL,
    "originalName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "url" TEXT NOT NULL,
    "type" "MediaType" NOT NULL DEFAULT 'IMAGE',
    "title" TEXT,
    "altText" TEXT,
    "width" INTEGER,
    "height" INTEGER,
    "dataModuleId" TEXT,
    "uploadedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MediaAsset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Part" (
    "id" TEXT NOT NULL,
    "partNumber" TEXT NOT NULL,
    "cageCode" TEXT,
    "nsn" TEXT,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "manufacturer" TEXT,
    "unitOfMeasure" TEXT NOT NULL DEFAULT 'EA',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Part_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IpcFigure" (
    "id" TEXT NOT NULL,
    "dataModuleId" TEXT NOT NULL,
    "figureNumber" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "mediaId" TEXT,
    "orderIndex" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IpcFigure_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IpcItem" (
    "id" TEXT NOT NULL,
    "figureId" TEXT NOT NULL,
    "itemNumber" TEXT NOT NULL,
    "partId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "notes" TEXT,
    "hotspotX" DOUBLE PRECISION,
    "hotspotY" DOUBLE PRECISION,

    CONSTRAINT "IpcItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Fault" (
    "id" TEXT NOT NULL,
    "dataModuleId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "startStepId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Fault_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FaultStep" (
    "id" TEXT NOT NULL,
    "faultId" TEXT NOT NULL,
    "kind" "FaultStepKind" NOT NULL DEFAULT 'QUESTION',
    "text" TEXT NOT NULL,
    "detail" TEXT,
    "mediaId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FaultStep_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FaultTransition" (
    "id" TEXT NOT NULL,
    "fromId" TEXT NOT NULL,
    "toId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "orderIndex" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "FaultTransition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Bookmark" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "dataModuleId" TEXT NOT NULL,
    "label" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Bookmark_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Annotation" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "dataModuleId" TEXT NOT NULL,
    "blockId" TEXT,
    "text" TEXT NOT NULL,
    "color" TEXT NOT NULL DEFAULT '#fde047',
    "resolved" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Annotation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "action" TEXT NOT NULL,
    "entity" TEXT NOT NULL,
    "entityId" TEXT,
    "metadata" JSONB,
    "ipAddress" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");

-- CreateIndex
CREATE UNIQUE INDEX "Publication_code_key" ON "Publication"("code");

-- CreateIndex
CREATE INDEX "Publication_status_idx" ON "Publication"("status");

-- CreateIndex
CREATE INDEX "Publication_code_idx" ON "Publication"("code");

-- CreateIndex
CREATE UNIQUE INDEX "DataModule_dmc_key" ON "DataModule"("dmc");

-- CreateIndex
CREATE INDEX "DataModule_publicationId_idx" ON "DataModule"("publicationId");

-- CreateIndex
CREATE INDEX "DataModule_parentId_idx" ON "DataModule"("parentId");

-- CreateIndex
CREATE INDEX "DataModule_type_idx" ON "DataModule"("type");

-- CreateIndex
CREATE INDEX "DataModule_status_idx" ON "DataModule"("status");

-- CreateIndex
CREATE INDEX "DataModuleVersion_dataModuleId_idx" ON "DataModuleVersion"("dataModuleId");

-- CreateIndex
CREATE UNIQUE INDEX "DataModuleVersion_dataModuleId_version_key" ON "DataModuleVersion"("dataModuleId", "version");

-- CreateIndex
CREATE INDEX "CrossReference_fromId_idx" ON "CrossReference"("fromId");

-- CreateIndex
CREATE INDEX "CrossReference_toId_idx" ON "CrossReference"("toId");

-- CreateIndex
CREATE UNIQUE INDEX "CrossReference_fromId_toId_key" ON "CrossReference"("fromId", "toId");

-- CreateIndex
CREATE INDEX "MediaAsset_dataModuleId_idx" ON "MediaAsset"("dataModuleId");

-- CreateIndex
CREATE INDEX "MediaAsset_type_idx" ON "MediaAsset"("type");

-- CreateIndex
CREATE UNIQUE INDEX "Part_partNumber_key" ON "Part"("partNumber");

-- CreateIndex
CREATE INDEX "Part_partNumber_idx" ON "Part"("partNumber");

-- CreateIndex
CREATE INDEX "Part_nsn_idx" ON "Part"("nsn");

-- CreateIndex
CREATE INDEX "IpcFigure_dataModuleId_idx" ON "IpcFigure"("dataModuleId");

-- CreateIndex
CREATE INDEX "IpcItem_figureId_idx" ON "IpcItem"("figureId");

-- CreateIndex
CREATE INDEX "IpcItem_partId_idx" ON "IpcItem"("partId");

-- CreateIndex
CREATE UNIQUE INDEX "Fault_code_key" ON "Fault"("code");

-- CreateIndex
CREATE INDEX "Fault_dataModuleId_idx" ON "Fault"("dataModuleId");

-- CreateIndex
CREATE INDEX "FaultStep_faultId_idx" ON "FaultStep"("faultId");

-- CreateIndex
CREATE INDEX "FaultTransition_fromId_idx" ON "FaultTransition"("fromId");

-- CreateIndex
CREATE INDEX "FaultTransition_toId_idx" ON "FaultTransition"("toId");

-- CreateIndex
CREATE INDEX "Bookmark_userId_idx" ON "Bookmark"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Bookmark_userId_dataModuleId_key" ON "Bookmark"("userId", "dataModuleId");

-- CreateIndex
CREATE INDEX "Annotation_userId_idx" ON "Annotation"("userId");

-- CreateIndex
CREATE INDEX "Annotation_dataModuleId_idx" ON "Annotation"("dataModuleId");

-- CreateIndex
CREATE INDEX "AuditLog_userId_idx" ON "AuditLog"("userId");

-- CreateIndex
CREATE INDEX "AuditLog_entity_idx" ON "AuditLog"("entity");

-- CreateIndex
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");

-- AddForeignKey
ALTER TABLE "Publication" ADD CONSTRAINT "Publication_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DataModule" ADD CONSTRAINT "DataModule_publicationId_fkey" FOREIGN KEY ("publicationId") REFERENCES "Publication"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DataModule" ADD CONSTRAINT "DataModule_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "DataModule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DataModuleVersion" ADD CONSTRAINT "DataModuleVersion_dataModuleId_fkey" FOREIGN KEY ("dataModuleId") REFERENCES "DataModule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DataModuleVersion" ADD CONSTRAINT "DataModuleVersion_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CrossReference" ADD CONSTRAINT "CrossReference_fromId_fkey" FOREIGN KEY ("fromId") REFERENCES "DataModule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CrossReference" ADD CONSTRAINT "CrossReference_toId_fkey" FOREIGN KEY ("toId") REFERENCES "DataModule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MediaAsset" ADD CONSTRAINT "MediaAsset_dataModuleId_fkey" FOREIGN KEY ("dataModuleId") REFERENCES "DataModule"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MediaAsset" ADD CONSTRAINT "MediaAsset_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IpcFigure" ADD CONSTRAINT "IpcFigure_dataModuleId_fkey" FOREIGN KEY ("dataModuleId") REFERENCES "DataModule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IpcFigure" ADD CONSTRAINT "IpcFigure_mediaId_fkey" FOREIGN KEY ("mediaId") REFERENCES "MediaAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IpcItem" ADD CONSTRAINT "IpcItem_figureId_fkey" FOREIGN KEY ("figureId") REFERENCES "IpcFigure"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IpcItem" ADD CONSTRAINT "IpcItem_partId_fkey" FOREIGN KEY ("partId") REFERENCES "Part"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Fault" ADD CONSTRAINT "Fault_dataModuleId_fkey" FOREIGN KEY ("dataModuleId") REFERENCES "DataModule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FaultStep" ADD CONSTRAINT "FaultStep_faultId_fkey" FOREIGN KEY ("faultId") REFERENCES "Fault"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FaultStep" ADD CONSTRAINT "FaultStep_mediaId_fkey" FOREIGN KEY ("mediaId") REFERENCES "MediaAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FaultTransition" ADD CONSTRAINT "FaultTransition_fromId_fkey" FOREIGN KEY ("fromId") REFERENCES "FaultStep"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FaultTransition" ADD CONSTRAINT "FaultTransition_toId_fkey" FOREIGN KEY ("toId") REFERENCES "FaultStep"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Bookmark" ADD CONSTRAINT "Bookmark_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Bookmark" ADD CONSTRAINT "Bookmark_dataModuleId_fkey" FOREIGN KEY ("dataModuleId") REFERENCES "DataModule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Annotation" ADD CONSTRAINT "Annotation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Annotation" ADD CONSTRAINT "Annotation_dataModuleId_fkey" FOREIGN KEY ("dataModuleId") REFERENCES "DataModule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
