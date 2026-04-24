import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'

export default function Home() {
  if (cookies().has('mallihub_auth')) {
    redirect('/dashboard')
  }
  redirect('/login')
}
