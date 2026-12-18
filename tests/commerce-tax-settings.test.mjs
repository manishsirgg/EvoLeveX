import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {validGstin,parseSupplierSettings,parseTaxClassification} from '../src/lib/commerce-tax-settings.ts'
const form=values=>{const f=new FormData();for(const [k,v] of Object.entries(values))f.set(k,v);return f}
test('GSTIN checksum validates and rejects altered numbers',()=>{
 assert.equal(validGstin('27AAPFU0939F1ZV'),true)
 assert.equal(validGstin('27AAPFU0939F1ZX'),false)
})
test('supplier draft permits unknown legal registration details',()=>{
 const values={legal_name:'',trade_name:'Example',gstin:'27AAPFU0939F1ZV',registered_address:'Example address',registration_type:'unconfirmed',review_reference:'',invoice_prefix:'EVX'}
 assert.equal(parseSupplierSettings(form(values)).state_code,'27')
 assert.throws(()=>parseSupplierSettings(form({...values,invoice_prefix:'wrong/'})))
})
test('draft tax classifications validate HSN, rate and country without applying defaults',()=>{
 const values={id:'',catalog_group:'store',product_scope:'T-shirts',market:'IN',classification_code:'',treatment:'unreviewed',tax_rate:'',review_reference:''}
 assert.equal(parseTaxClassification(form(values)).values.tax_rate,null)
 assert.equal(parseTaxClassification(form({...values,classification_code:'6109',tax_rate:'5'})).values.tax_rate,5)
 for(const invalid of [{tax_rate:'101'},{tax_rate:'4.123'},{classification_code:'ABC'},{market:'IND'},{treatment:'exempt',tax_rate:'5'}])assert.throws(()=>parseTaxClassification(form({...values,...invalid})))
})
test('settings use service-only tables and authorize every write',()=>{
 const sql=readFileSync(new URL('../supabase/manual/491_commerce_tax_settings.sql',import.meta.url),'utf8')
 assert.match(sql,/ENABLE ROW LEVEL SECURITY/)
 assert.match(sql,/FROM PUBLIC,anon,authenticated,service_role/)
 assert.doesNotMatch(sql,/GRANT[^;]+TO authenticated/)
 const actions=readFileSync(new URL('../src/app/admin/commerce/tax/actions.ts',import.meta.url),'utf8')
 assert.equal((actions.match(/await requireAdmin\(\)/g)||[]).length,2)
 assert.doesNotMatch(actions,/finalize|payment_status|evo_store_merchant/)
})
