import { redirect } from 'next/navigation'

// The standalone courses page was removed. Courses now live in the dashboard and profile.
export default function CoursesRedirect() {
  redirect('/dashboard')
}
