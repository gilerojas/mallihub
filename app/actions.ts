'use server'

import { revalidatePath, revalidateTag } from 'next/cache'

import { WAREHOUSE_CACHE_TAG } from '@/lib/server/contracts'

export async function triggerDataRefresh() {
  revalidateTag(WAREHOUSE_CACHE_TAG)
  revalidatePath('/', 'layout')
  revalidatePath('/dashboard')
  revalidatePath('/matchups')
  revalidatePath('/teams')
  revalidatePath('/players')

  return { refreshedAt: new Date().toISOString() }
}
