export const policyPages = {
  'privacy-policy': {
    title: 'Privacy Policy',
    sections: [
      { heading: 'About this notice', body: 'This draft describes data handling supported by the current EvoLeveX application. The operator identity, privacy contact, retention schedule and applicable rights process must be confirmed before publication.' },
      { heading: 'Account and profile information', body: 'Registration uses your name, email address and password through Supabase Auth. Your account profile can contain a display name, username, biography and avatar. These details support account access, identification and participation in the platform.' },
      { heading: 'Community and content activity', body: 'Discussions and replies may be visible to other visitors. Likes, bookmarks, reports and content views support interaction, moderation and platform features. Avoid posting private information about yourself or others.' },
      { heading: 'Cookies and browser storage', body: 'Authentication uses session cookies. Content view tracking can use a randomly generated viewer-session cookie with a 30-day lifetime. Currency preferences and cart functionality may use browser storage or cookies.' },
      { heading: 'Orders and external services', body: 'Where purchasing is available, the platform processes order and payment references, currency and amounts, and delivery addresses where needed. The application integrates with Supabase, Vercel and Razorpay and links to external social platforms. External services have their own privacy notices.' },
      { heading: 'Managing your information', body: 'You can edit supported profile fields, remove your avatar and change your password through account settings. Account deletion, access requests, correction requests, retention and grievance handling require an approved operating procedure before public launch.' },
    ],
  },
  'terms-and-conditions': {
    title: 'Terms and Conditions',
    sections: [
      { heading: 'Scope', body: 'EvoLeveX provides educational content, videos, community features and catalogs of resources and merchandise. Availability depends on the current release. Browsing a catalog does not guarantee that purchasing is enabled.' },
      { heading: 'Your account', body: 'Provide accurate information, protect your credentials and do not access another person’s account. Do not bypass security controls, impersonate others or interfere with the service.' },
      { heading: 'Content and conduct', body: 'Respect intellectual property rights and the Community Guidelines. Only submit material you are authorized to share. Do not redistribute protected paid resources without permission.' },
      { heading: 'Purchases', body: 'Before placing an order, review the product format, price, currency and applicable purchase terms. Refund, cancellation, shipping, delivery and digital-access policies must be approved before activating the relevant commercial feature.' },
      { heading: 'Before publication', body: 'The contracting operator, eligibility rules, content licence terms, governing law, dispute process and applicable consumer protections require operator and legal review. Nothing in this draft removes statutory rights.' },
    ],
  },
  'community-guidelines': {
    title: 'Community Guidelines',
    sections: [
      { heading: 'Build better conversations', body: 'Evo Circle is for considered discussion about personal growth, relationships, discipline, performance and life strategy. Challenge ideas with evidence and respect rather than attacking people.' },
      { heading: 'Protect people and privacy', body: 'Do not post threats, harassment, hate, private information, non-consensual intimate material, exploitation or encouragement of self-harm. Do not target individuals for abuse or publish another person’s identifying details without permission.' },
      { heading: 'Contribute responsibly', body: 'Avoid spam, deceptive promotions, scams, impersonation, copyright infringement and dangerous misinformation. Disclose relevant commercial interests and do not present unqualified advice as professional guidance.' },
      { heading: 'Reporting and moderation', body: 'Use the available report controls for problematic discussions or replies. Moderators may review reports and take action using the available moderation tools. Specific appeals and enforcement procedures require approval before launch.' },
    ],
  },
  disclaimer: {
    title: 'Disclaimer',
    sections: [
      { heading: 'Educational information', body: 'EvoLeveX content is provided for general education and reflection. It is not individualized medical, mental health, legal, investment or financial advice.' },
      { heading: 'Decisions and results', body: 'Individual circumstances differ. No particular outcome in fitness, relationships, income, wellbeing or personal development is guaranteed. Seek appropriately qualified advice when necessary.' },
      { heading: 'Community and external material', body: 'Member contributions reflect the contributor’s views. External links and embedded content may be governed by separate terms. Evaluate information critically before acting.' },
    ],
  },
  contact: {
    title: 'Contact Us',
    sections: [
      { heading: 'General enquiries', body: 'The official support email and operator contact details are pending confirmation. Do not send passwords, payment credentials or sensitive personal information through public discussions or social media.' },
      { heading: 'Account and community support', body: 'Use account settings for supported profile and security changes, and Evo Circle reporting controls for community concerns. A dedicated privacy, grievance and commercial support channel must be confirmed before publication.' },
    ],
  },
} as const

export type PolicySlug = keyof typeof policyPages

export const policyLinks = [
  { href: '/privacy-policy', label: 'Privacy Policy' },
  { href: '/terms-and-conditions', label: 'Terms and Conditions' },
  { href: '/community-guidelines', label: 'Community Guidelines' },
  { href: '/disclaimer', label: 'Disclaimer' },
  { href: '/contact', label: 'Contact Us' },
] as const
