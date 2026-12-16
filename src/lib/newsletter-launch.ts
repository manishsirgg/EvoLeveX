import 'server-only'
export function launchChecks(){
 const e=process.env
 return [
 {label:'Brevo API key',configured:!!e.BREVO_API_KEY},
 {label:'Sender email',configured:!!e.NEWSLETTER_SENDER_EMAIL},
 {label:'Marketing folder ID',configured:/^[1-9][0-9]*$/.test(e.BREVO_NEWSLETTER_FOLDER_ID??'')},
 {label:'Webhook authentication',configured:(e.BREVO_NEWSLETTER_WEBHOOK_SECRET?.length??0)>=32},
 {label:'Rate limit secret',configured:(e.NEWSLETTER_RATE_LIMIT_SECRET?.length??0)>=32},
 {label:'Turnstile public and private keys',configured:!!e.NEXT_PUBLIC_NEWSLETTER_TURNSTILE_SITE_KEY&&!!e.NEWSLETTER_TURNSTILE_SECRET_KEY},
 {label:'Scheduler secret',configured:(e.NEWSLETTER_CRON_SECRET?.length??0)>=32},
 {label:'Business postal address',configured:!!e.NEWSLETTER_POSTAL_ADDRESS?.trim()},
 {label:'Internal test inbox',configured:!!e.NEWSLETTER_TEST_EMAIL},
 ]
}
export function launchAuthorized(){return process.env.NEWSLETTER_LAUNCH_VERIFIED==='true'&&launchChecks().every(c=>c.configured)}
