'use server'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'

export async function loginAction(formData: FormData) {
  const password = formData.get('password') as string
  
  if (password === process.env.PASSWORD) {
    cookies().set('mallihub_auth', 'true', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 60 * 60 * 24 * 7, // 7 days
      path: '/',
    })
    return { success: true }
  }
  
  return { success: false, error: 'Invalid password' }
}

export async function logoutAction() {
  cookies().delete('mallihub_auth')
  redirect('/login')
}
