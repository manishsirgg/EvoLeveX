import { requireAdmin } from '@/lib/admin-auth'
import { getEditorOptions, getMagazineLibraryOptions } from '@/lib/admin-daily-editor'
import { ArticleEditor } from '../article-editor'

export default async function NewArticlePage() {
  await requireAdmin()
  const [options, magazineOptions] = await Promise.all([getEditorOptions(), getMagazineLibraryOptions()])
  return <ArticleEditor article={null} categories={options.categories} tags={options.tags} magazineOptions={magazineOptions} optionsError={options.hasError || magazineOptions.hasError} warning={options.hasError || magazineOptions.hasError ? 'Some editorial categories or content choices could not be loaded. Refresh before publishing.' : undefined} />
}
