-- CreateTable
CREATE TABLE "respondent_copy" (
    "workspaceId" TEXT NOT NULL,
    "formId" TEXT NOT NULL,
    "recipientHash" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "responseId" TEXT NOT NULL,

    CONSTRAINT "respondent_copy_pkey" PRIMARY KEY ("formId","recipientHash","day")
);

-- CreateIndex
CREATE INDEX "respondent_copy_workspaceId_day_idx" ON "respondent_copy"("workspaceId", "day");

-- AddForeignKey
ALTER TABLE "respondent_copy" ADD CONSTRAINT "respondent_copy_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
