import { requireAdmin } from '@/lib/admin-auth'
import { getVaultCategories, getVaultInstructors } from '@/lib/admin-vault'
import { ProductCreationWizard } from '../product-creation-wizard'

export default async function NewVaultProductPage() {
  await requireAdmin()
  const [options, categoryOptions] = await Promise.all([getVaultInstructors(), getVaultCategories()])
  return <ProductCreationWizard
    categories={categoryOptions.categories}
    categoriesError={categoryOptions.hasError}
    instructors={options.instructors}
    instructorsError={options.hasError}
  />
}
