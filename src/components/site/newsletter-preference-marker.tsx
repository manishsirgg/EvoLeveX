'use client'

import { useEffect } from 'react'

export function NewsletterPreferenceMarker({subscribed}:{subscribed:boolean}) {
  useEffect(() => {
    try {
      if (subscribed) window.localStorage.setItem('evolevex_newsletter_subscribed_v1','yes')
      else {
        window.localStorage.removeItem('evolevex_newsletter_subscribed_v1')
        window.sessionStorage.removeItem('evolevex_newsletter_popup_dismissed_session_v1')
      }
    } catch {
      // Server-side subscriber status remains authoritative.
    }
  }, [subscribed])
  return null
}
