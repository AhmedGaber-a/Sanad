// src/app/meeting/[id]/page.tsx
// This page used to contain fake participants and chat messages. It was not linked from anywhere.
// Real video calls live under /collab/[id], so this route now just sends visitors home.
import { redirect } from 'next/navigation';

export default function MeetingPage() {
  redirect('/');
}
