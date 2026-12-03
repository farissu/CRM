-- AlterTable
ALTER TABLE "conversations" ADD COLUMN     "lastFollowUpAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "auto_follow_up_settings" (
    "id" TEXT NOT NULL DEFAULT 'singleton',
    "isEnabled" BOOLEAN NOT NULL DEFAULT false,
    "templateId" TEXT,
    "enabledAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "auto_follow_up_settings_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "auto_follow_up_settings" ADD CONSTRAINT "auto_follow_up_settings_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "message_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;
