-- AlterTable
ALTER TABLE "form" ADD COLUMN     "confirmRespondent" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "webhook_delivery" ADD COLUMN     "durationMs" INTEGER,
ADD COLUMN     "error" TEXT,
ADD COLUMN     "test" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "form_visit" (
    "formId" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "visits" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "form_visit_pkey" PRIMARY KEY ("formId","day")
);

-- AddForeignKey
ALTER TABLE "form_visit" ADD CONSTRAINT "form_visit_formId_fkey" FOREIGN KEY ("formId") REFERENCES "form"("id") ON DELETE CASCADE ON UPDATE CASCADE;
