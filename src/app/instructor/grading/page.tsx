// src/app/instructor/grading/page.tsx
// تقييم أعمال السنة = المشاريع العملية. تبادل المهارات صفحة منفصلة بره القسم ده.
import { redirect } from 'next/navigation';

export default function DoctorGradingIndex() {
  redirect('/instructor/grading/projects');
}
