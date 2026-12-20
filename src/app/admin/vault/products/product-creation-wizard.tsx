"use client"

import { FormEvent, useRef, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import type { Instructor, VaultCategory } from "@/lib/admin-vault"
import type { VaultKind } from "@/lib/admin-vault-validation"
import { slugifyVault } from "@/lib/admin-vault-validation"
import { CurrencyPreview } from "@/app/admin/pricing/currency-preview"
import { createVaultProductDraftAction, updateVaultProductDraftAction } from "./actions"
import { BookPdfManager } from "./book-pdf-manager"
import { ProductGalleryManager } from "./product-gallery-manager"

const input = "mt-2 w-full border border-white/15 bg-black/30 px-3 py-3 text-sm text-white outline-none focus:border-amber-300"
const label = "block text-xs font-bold uppercase tracking-wider text-zinc-400"
const steps = ["Basics", "Pricing & details", "Files & images", "SEO & publish"]

export function ProductCreationWizard({ categories, categoriesError, instructors, instructorsError }: { categories: VaultCategory[]; categoriesError: boolean; instructors: Instructor[]; instructorsError: boolean }) {
  const formRef = useRef<HTMLFormElement>(null)
  const coverInputRef = useRef<HTMLInputElement>(null)
  const router = useRouter()
  const [step, setStep] = useState(0)
  const [kind, setKind] = useState<VaultKind>("book")
  const [name, setName] = useState("")
  const [slug, setSlug] = useState("")
  const [slugTouched, setSlugTouched] = useState(false)
  const [price, setPrice] = useState("0.00")
  const [productId, setProductId] = useState<string | null>(null)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [pending, startTransition] = useTransition()

  async function saveDraft(publishing = false): Promise<string | null> {
    if (!formRef.current) return null
    const data = new FormData(formRef.current)
    if (!publishing) { data.delete("is_active"); data.set("is_featured", "off") }
    const result = productId
      ? await updateVaultProductDraftAction(productId, data)
      : await createVaultProductDraftAction(data)
    if (result.productId) setProductId(result.productId)
    if (result.error || !result.productId) {
      setError(result.error ?? "The draft could not be saved.")
      return null
    }
    if (result.warning) setNotice(result.warning)
    if (coverInputRef.current) coverInputRef.current.value = ""
    setError("")
    return result.productId
  }

  function continueToFiles() {
    startTransition(async () => {
      const savedId = await saveDraft()
      if (savedId) router.push("/admin/vault/products/" + savedId + "/edit?step=files")
    })
  }

  function publish() {
    startTransition(async () => {
      if (!productId) {
        setError("Save the product draft before publishing.")
        setStep(1)
        return
      }
      const savedId = await saveDraft(true)
      if (!savedId) return
      router.push("/admin/vault/products/" + savedId + "/edit?success=saved")
    })
  }

  return <section>
    <header className="flex flex-wrap items-end justify-between gap-5">
      <div><p className="text-xs font-semibold uppercase tracking-[.2em] text-amber-300">Evo Vault · Guided setup</p><h1 className="mt-3 text-3xl font-semibold">Add product</h1><p className="mt-3 text-zinc-400">Create and publish a book or course in four guided steps.</p></div>
      <a href="/admin/vault/products" className="button-secondary px-4 py-3 text-sm font-bold">Back to products</a>
    </header>

    <nav aria-label="Product creation steps" className="mt-7 grid grid-cols-2 gap-2 sm:grid-cols-4">
      {steps.map((title, index) => <button key={title} type="button" onClick={() => { if (index <= step || (index === 2 && productId) || (index === 3 && productId)) setStep(index) }} className={"border px-3 py-3 text-left text-xs font-bold sm:text-sm " + (step === index ? "border-amber-300 bg-amber-300/10 text-amber-200" : "border-white/10 text-zinc-500")}>
        <span className="block text-[10px] uppercase tracking-widest">Step {index + 1}</span>{title}
      </button>)}
    </nav>
    {error ? <p role="alert" className="mt-5 border border-rose-400/30 bg-rose-400/5 p-4 text-sm text-rose-200">{error}</p> : null}
    {notice ? <p role="status" className="mt-4 border border-amber-300/30 bg-amber-300/5 p-3 text-sm text-amber-200">{notice}</p> : null}
    {categoriesError ? <p role="alert" className="mt-4 border border-rose-400/30 p-4 text-sm text-rose-200">Category options could not be loaded. Refresh before continuing.</p> : null}
    {instructorsError && kind === "course" ? <p role="alert" className="mt-4 border border-rose-400/30 p-4 text-sm text-rose-200">Instructor options could not be loaded. Refresh before continuing.</p> : null}

    <form ref={formRef} onSubmit={(event: FormEvent<HTMLFormElement>) => event.preventDefault()} className="mt-7 space-y-7">
      <section hidden={step !== 0} className="border border-white/10 bg-zinc-950/40 p-5 sm:p-7">
        <h2 className="text-xl font-semibold">Product basics</h2>
        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <div><label htmlFor="kind" className={label}>Product type</label><select id="kind" name="kind" value={kind} onChange={event => setKind(event.target.value as VaultKind)} className={input}><option value="book">Book</option><option value="course">Course</option></select></div>
          <div><label htmlFor="category_id" className={label}>Category</label><select id="category_id" name="category_id" required defaultValue="" className={input}><option value="" disabled>Select a category</option>{categories.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></div>
          <div><label htmlFor="product_mode" className={label}>Product mode</label><select id="product_mode" name="product_mode" defaultValue="digital" className={input}><option value="digital">Digital</option><option value="physical">Physical</option><option value="hybrid">Hybrid</option></select></div>
          <div><label htmlFor="name" className={label}>Product name</label><input id="name" name="name" required value={name} onChange={event => { setName(event.target.value); if (!slugTouched) setSlug(slugifyVault(event.target.value)) }} className={input} /></div>
          <div><label htmlFor="slug" className={label}>URL slug</label><input id="slug" name="slug" required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" value={slug} onChange={event => { setSlugTouched(true); setSlug(event.target.value) }} className={input} /></div>
          <div><label htmlFor="sort_order" className={label}>Display order</label><input id="sort_order" name="sort_order" type="number" step="1" defaultValue="0" className={input} /></div>
          <div className="md:col-span-2"><label htmlFor="cover_image" className={label}>Cover image (JPG, PNG or WebP · max 5 MB)</label><input ref={coverInputRef} id="cover_image" name="cover_image" type="file" accept="image/jpeg,image/png,image/webp" className={input + " file:mr-4 file:border-0 file:bg-amber-300 file:px-3 file:py-2 file:font-bold file:text-black"} /><input type="hidden" name="cover_intent" value="keep" /></div>
          <div className="md:col-span-2"><label htmlFor="short_description" className={label}>Short description</label><textarea id="short_description" name="short_description" rows={3} className={input} /></div>
          <div className="md:col-span-2"><label htmlFor="description" className={label}>Full description</label><textarea id="description" name="description" rows={7} className={input} /></div>
        </div>
      </section>

      <section hidden={step !== 1} className="space-y-7">
        <div className="border border-white/10 bg-zinc-950/40 p-5 sm:p-7">
          <h2 className="text-xl font-semibold">Pricing</h2><p className="mt-2 text-sm text-zinc-500">Set the master selling price in USD. Customer currencies are converted automatically.</p>
          <input type="hidden" name="currency" value="USD" />
          <div className="mt-5 max-w-xl"><label htmlFor="price" className={label}>Selling price (USD)</label><input id="price" name="price" required type="number" min="0" step="0.01" value={price} onChange={event => setPrice(event.target.value)} className={input} /><CurrencyPreview amount={price} /></div>
        </div>
        {kind === "book" ? <div className="border border-white/10 bg-zinc-950/40 p-5 sm:p-7"><h2 className="text-xl font-semibold">Book specifications</h2><div className="mt-6 grid gap-6 md:grid-cols-2">
          <div><label htmlFor="author_name" className={label}>Author name</label><input id="author_name" name="author_name" className={input} /></div>
          <div className="md:col-span-2"><label htmlFor="author_intro" className={label}>About author</label><textarea id="author_intro" name="author_intro" rows={4} className={input} placeholder="A short introduction to the author" /></div>
          <div><label htmlFor="isbn" className={label}>ISBN (optional)</label><input id="isbn" name="isbn" className={input} /></div>
          <div><label htmlFor="page_count" className={label}>Page count</label><input id="page_count" name="page_count" type="number" min="1" step="1" className={input} /></div>
          <div><label htmlFor="physical_weight_g" className={label}>Physical weight (g, for physical/hybrid)</label><input id="physical_weight_g" name="physical_weight_g" type="number" min="1" step="1" className={input} /></div>
          <div className="md:col-span-2"><label htmlFor="preview_text" className={label}>Preview text / sample excerpt</label><textarea id="preview_text" name="preview_text" rows={5} className={input} /></div>
        </div></div> : <div className="border border-white/10 bg-zinc-950/40 p-5 sm:p-7"><h2 className="text-xl font-semibold">Course specifications</h2><div className="mt-6 grid gap-6 md:grid-cols-2">
          <div><label htmlFor="instructor_id" className={label}>Instructor</label><select id="instructor_id" name="instructor_id" defaultValue="" className={input}><option value="">No instructor</option>{instructors.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}</select></div>
          <div><label htmlFor="level" className={label}>Level</label><input id="level" name="level" className={input} /></div>
          <div><label htmlFor="subtitle" className={label}>Subtitle</label><input id="subtitle" name="subtitle" className={input} /></div>
          <div><label htmlFor="duration_minutes" className={label}>Duration (minutes)</label><input id="duration_minutes" name="duration_minutes" type="number" min="1" step="1" className={input} /></div>
          <div className="md:col-span-2"><label htmlFor="preview_video_url" className={label}>Preview video URL</label><input id="preview_video_url" name="preview_video_url" type="url" className={input} /></div>
          <label className="flex gap-3 text-sm"><input name="certificate_available" type="checkbox" className="accent-amber-300" />Certificate available</label>
        </div></div>}
      </section>
    <section hidden={step !== 3} className="mt-7 border border-white/10 bg-zinc-950/40 p-5 sm:p-7">
      <h2 className="text-xl font-semibold">SEO and publishing</h2>
      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <div><label htmlFor="seo_title" className={label}>SEO title</label><input id="seo_title" name="seo_title" className={input} /></div>
        <div><label htmlFor="seo_description" className={label}>SEO description</label><textarea id="seo_description" name="seo_description" rows={4} className={input} /></div>
        <label className="flex gap-3 text-sm"><input name="is_active" type="checkbox" className="accent-amber-300" />Publish immediately</label>
        <label className="flex gap-3 text-sm"><input name="is_featured" type="checkbox" className="accent-amber-300" />Feature this product</label>
      </div>
      {kind === "book" ? <p className="mt-5 text-xs text-zinc-500">Digital and hybrid books require at least one protected PDF before publication. Physical-only books may be published without a PDF.</p> : null}<p className="mt-2 text-xs text-zinc-500">Tick “Publish immediately” to make this listing visible in the store. Otherwise, it will remain a draft.</p>
      <button type="button" onClick={publish} disabled={pending || !productId} className="button-primary mt-7 px-5 py-3 text-sm font-bold">{pending ? "Saving…" : "Finish & save product"}</button>
      {!productId ? <p className="mt-3 text-xs text-amber-200">Complete the previous steps and save the draft before publishing.</p> : null}
    </section>
    </form>

    {step === 2 ? <section className="mt-7 space-y-6">
      <div className="border border-amber-300/20 bg-zinc-950/40 p-5 sm:p-7"><h2 className="text-xl font-semibold">Upload files and product images</h2><p className="mt-2 text-sm text-zinc-400">Your product is safely saved as a private draft. Upload its protected PDFs and supporting images here. You can return to previous steps without losing the draft.</p></div>
      {productId && kind === "book" ? <BookPdfManager productId={productId} assets={[]} hasError={false} /> : null}
      {productId ? <ProductGalleryManager productId={productId} images={[]} hasError={false} /> : null}
      {!productId ? <p role="alert" className="border border-amber-300/30 p-4 text-sm text-amber-200">Save the product details before uploading files.</p> : null}
    </section> : null}

    <div className="mt-7 flex flex-wrap justify-between gap-3 border-t border-white/10 pt-5">
      <button type="button" disabled={pending || step === 0} onClick={() => setStep(value => Math.max(0, value - 1))} className="button-secondary px-5 py-3 text-sm font-bold">Back</button>
      {step === 0 ? <button type="button" disabled={pending || categoriesError} onClick={() => setStep(1)} className="button-primary px-5 py-3 text-sm font-bold">Continue</button> : null}
      {step === 1 ? <button type="button" disabled={pending || categoriesError || (kind === "course" && instructorsError)} onClick={continueToFiles} className="button-primary px-5 py-3 text-sm font-bold">{pending ? "Saving draft…" : "Save draft & continue to uploads"}</button> : null}
      {step === 2 ? <button type="button" disabled={pending} onClick={() => setStep(3)} className="button-primary px-5 py-3 text-sm font-bold">Continue to SEO & publishing</button> : null}
    </div>
  </section>
}
