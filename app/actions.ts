'use server'

import { flushCache } from '@/lib/data'
import { revalidatePath } from 'next/cache'
import { exec } from 'child_process'
import { promisify } from 'util'

const execAsync = promisify(exec)

export async function triggerDataRefresh() {
  if (process.env.NODE_ENV === 'development') {
    // Re-run the python pipeline directly on the user's machine to pull latest ESPN data!
    try {
      console.log('Running python export natively from Server Action...');
      await execAsync('cd ../fantasyXII && python -m fantasyxii export-web');
      console.log('Python export completed.');
    } catch(e) {
      console.error("Failed to run python export", e);
    }
  }
  
  flushCache()
  revalidatePath('/', 'layout')
}
