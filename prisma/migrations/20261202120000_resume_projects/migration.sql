-- CreateTable
CREATE TABLE "Project" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "name" TEXT NOT NULL,
    "role" TEXT,
    "url" TEXT,
    "technologies" TEXT,
    "startDate" DATETIME,
    "endDate" DATETIME,
    "description" TEXT NOT NULL,
    "resumeSectionId" TEXT,
    CONSTRAINT "Project_resumeSectionId_fkey" FOREIGN KEY ("resumeSectionId") REFERENCES "ResumeSection" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
