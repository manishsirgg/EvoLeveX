import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read=p=>readFileSync(new URL('../src/'+p,import.meta.url),'utf8')
test('footer uses verified auth state and mutually exclusive member links',()=>{
 const footer=read('components/site/site-footer.tsx')
 assert.ok(footer.includes('await supabase.auth.getUser()'))
 assert.match(footer,/\{user \? <>[\s\S]*?My account[\s\S]*?<\/> : <>[\s\S]*?Sign in/)
 assert.ok(footer.includes('href="/auth/register"'))
 assert.ok(footer.includes('{legalOperator.name}'))
 assert.ok(footer.includes('<DonationButton />'))
 assert.ok(footer.includes('policyLinks.map'))
})
test('restored support button uses existing Razorpay integration',()=>{
 const donation=read('components/site/donation-button.tsx')
 assert.ok(donation.includes('https://checkout.razorpay.com/v1/payment-button.js'))
 assert.ok(donation.includes('RAZORPAY_PAYMENT_BUTTON_ID'))
})
