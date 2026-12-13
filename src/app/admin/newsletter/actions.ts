'use server'
import {requireAdmin} from '@/lib/admin-auth'
import {redirect} from 'next/navigation'
// Retire the old plain-text mutation to prevent overwriting structured designs.
export async function saveEdition(){await requireAdmin();redirect('/admin/newsletter/editor')}
