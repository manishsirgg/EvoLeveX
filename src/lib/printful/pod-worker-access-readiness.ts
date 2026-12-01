/**
 * Read-only, fail-closed POD worker access readiness audit.
 * Never creates roles, policies, routes, grants or credentials.
 */
export const POD_REQUIRED_GUARDS=Object.freeze([
 'evo_store_pod_quote_header_integrity',
 'evo_store_pod_quote_line_integrity',
 'evo_store_pod_quote_header_immutability',
 'evo_store_pod_quote_line_immutability',
 'evo_store_pod_quote_signed_intent_required',
 'evo_store_pod_intent_consumption_freshness',
 'evo_store_pod_intent_consumption_immutable',
])
export const POD_PRIVATE_TABLES=Object.freeze([
 'evo_store_pod_quote_snapshots',
 'evo_store_pod_quote_lines',
 'evo_store_pod_intent_consumptions',
 'evo_store_printful_product_maps',
 'evo_store_printful_variant_maps',
 'evo_store_printful_stores',
])
export const POD_REQUIRED_ROLES=Object.freeze([
 'evo_store_pod_quote_reader','evo_store_pod_quote_writer',
])

type AuditRow=Readonly<{kind:string;name:string;safe:boolean}>
type DeniedRoleRow=Readonly<{
 role_name:string;quote_insert:boolean;line_insert:boolean;nonce_insert:boolean
}>
type AuditQuery=(
 sql:string,params:readonly (readonly string[])[]
)=>Promise<Readonly<{rows:readonly (AuditRow|DeniedRoleRow)[]}>>

export async function inspectPodWorkerAccess(query:AuditQuery){
 const {rows}=await query(
  'SELECT \'role\'::text AS kind,r.rolname AS name,'+
  ' (r.rolcanlogin AND NOT r.rolsuper AND NOT r.rolbypassrls'+
  ' AND NOT r.rolcreaterole AND NOT r.rolcreatedb) AS safe'+
  ' FROM pg_catalog.pg_roles r WHERE r.rolname=ANY($1::text[])'+
  ' UNION ALL SELECT \'table\',c.relname,'+
  ' (c.relrowsecurity AND NOT EXISTS ('+
  ' SELECT 1 FROM pg_catalog.pg_policy pol WHERE pol.polrelid=c.oid'+
  ' AND pol.polpermissive AND 0::oid=ANY(pol.polroles))) AS safe'+
  ' FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace'+
  ' WHERE n.nspname=\'private\' AND c.relname=ANY($2::text[])'+
  ' UNION ALL SELECT \'trigger\',t.tgname,(t.tgenabled=\'O\') AS safe'+
  ' FROM pg_catalog.pg_trigger t JOIN pg_catalog.pg_class c ON c.oid=t.tgrelid'+
  ' JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace'+
  ' WHERE n.nspname=\'private\' AND t.tgname=ANY($3::text[]) AND NOT t.tgisinternal',
  [POD_REQUIRED_ROLES,POD_PRIVATE_TABLES,POD_REQUIRED_GUARDS],
 )
 const lookup=new Map()
 for(const record of rows){
  if(!('kind' in record))continue
  const row=record
  if(typeof row.kind!=='string'||typeof row.name!=='string'
   ||typeof row.safe!=='boolean')continue
  const key=row.kind+':'+row.name
  if(lookup.has(key))throw new Error('POD_AUDIT_DUPLICATE_RECORD')
  lookup.set(key,row.safe)
 }
 const checks=[
  ...POD_REQUIRED_ROLES.map(name=>({kind:'role',name})),
  ...POD_PRIVATE_TABLES.map(name=>({kind:'table',name})),
  ...POD_REQUIRED_GUARDS.map(name=>({kind:'trigger',name})),
 ].map(x=>({...x,safe:lookup.get(x.kind+':'+x.name)===true}))
 const deny=await query(
  'SELECT rolname AS role_name,'+
  ' has_table_privilege(rolname,\'private.evo_store_pod_quote_snapshots\',\'INSERT\') AS quote_insert,'+
  ' has_table_privilege(rolname,\'private.evo_store_pod_quote_lines\',\'INSERT\') AS line_insert,'+
  ' has_table_privilege(rolname,\'private.evo_store_pod_intent_consumptions\',\'INSERT\') AS nonce_insert'+
  ' FROM pg_catalog.pg_roles WHERE rolname IN (\'anon\',\'authenticated\',\'service_role\')'+
  ' ORDER BY rolname',
  [],
 )
 const forbidden=deny.rows.some(row=>!('quote_insert' in row)
  ||row.quote_insert!==false||row.line_insert!==false||row.nonce_insert!==false)
 const allPresent=deny.rows.length===3
 const ready=checks.every(x=>x.safe)&&allPresent&&!forbidden
 return {ready,checks,publicAppRolesDenied:allPresent&&!forbidden,
  reasons:[
   ...checks.filter(x=>!x.safe).map(x=>x.kind.toUpperCase()+'_MISSING_OR_UNSAFE:'+x.name),
   ...(!allPresent?['APP_ROLE_AUDIT_INCOMPLETE']:[]),
   ...(forbidden?['APP_ROLE_PRIVATE_INSERT_EXPOSED']:[]),
  ],
 }
}
