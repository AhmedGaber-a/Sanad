// src/lib/services/doctorScope.ts
// Scopes student visibility strictly to the assigned course offerings and teaching sections of the instructor.
// Instructors with no assignments see zero students.
import { getAuthorizedStudentIdsForInstructor } from './academicData';

export async function doctorStudentIds(doctorId: string): Promise<Set<string>> {
  return getAuthorizedStudentIdsForInstructor(doctorId);
}
