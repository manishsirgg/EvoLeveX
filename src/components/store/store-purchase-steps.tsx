import Link from 'next/link'

export function StorePurchaseSteps({current}:{current:'cart'|'delivery'|'payment'}) {
  const steps = ['Cart','Delivery','Payment','Complete']
  const active = current==='cart'?0:current==='delivery'?1:2
  return <nav aria-label="Purchase progress" className="evo-purchase-steps"><ol>
    {steps.map((label,index)=><li key={label} aria-current={index===active?'step':undefined} data-state={index===active?'current':index<active?'past':'next'}>
      <span className="evo-purchase-step-number">{String(index+1).padStart(2,'0')}</span>
      {index===0&&active>0?<Link href="/store/cart">{label}</Link>:<span>{label}</span>}
    </li>)}
  </ol></nav>
}
