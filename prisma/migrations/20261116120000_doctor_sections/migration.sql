-- Doctor teaching sections: one course, year, term and group, owned by one doctor.
CREATE TABLE "Section" (
    "id" TEXT NOT NULL,
    "dept" TEXT NOT NULL,
    "academicYear" INTEGER NOT NULL,
    "term" INTEGER NOT NULL,
    "courseName" TEXT NOT NULL,
    "groupName" TEXT NOT NULL,
    "doctorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Section_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Section_dept_academicYear_term_courseName_groupName_key"
    ON "Section"("dept", "academicYear", "term", "courseName", "groupName");
CREATE INDEX "Section_doctorId_idx" ON "Section"("doctorId");

ALTER TABLE "Section" ADD CONSTRAINT "Section_doctorId_fkey"
    FOREIGN KEY ("doctorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
