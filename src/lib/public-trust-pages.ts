export const legalOperator = {
  name: 'Infinity Global Advisory',
  email: 'evolevex@gmail.com',
  phone: '+91 8989601701',
  address: 'G3 Market Road, Near Bus Stand, Chhatarpur, Madhya Pradesh 471001, India',
  minimumAge: 18,
  version: '1.0',
} as const

export const policyPages = {
  'privacy-policy': {
    title: 'Privacy Policy',
    sections: [
      { heading: 'Who operates EvoLeveX', body: 'EvoLeveX is operated by Infinity Global Advisory in India. This notice covers the website, member accounts, editorial content, community and available commercial features.' },
      { heading: 'Information we process and why', body: 'We use your name and email for registration, authentication, account communications and support. Supabase Auth handles passwords and sessions. Profile fields include display name, username, biography and avatar. Discussions, replies, likes, bookmarks, reports and view activity support participation, moderation and platform operation. Public posts and profile information displayed with them may be visible to visitors. Do not publish confidential or sensitive information.' },
      { heading: 'Newsletter and email preferences', body: 'Newsletter sign-up is optional and separate from account registration. We record your email, consent version, request source, confirmation and withdrawal timestamps to administer subscriptions and prevent abuse. Security checks may use Cloudflare Turnstile and keyed network identifiers to limit repeated requests; raw network addresses are not stored in newsletter rate-limit records. Brevo processes email delivery and may process data internationally. Submitting the subscription form records your affirmative consent. Depending on configuration, your subscription may activate immediately without verifying email ownership or require an email confirmation before marketing delivery. We distinguish these consent methods in our records. You may withdraw consent through the unsubscribe link or contact support. We retain suppression records to respect your choice.' },
      { heading: 'Cookies and device storage', body: 'Session cookies support authentication. Random viewer identifiers can be stored in cookies for up to 30 days for content view tracking. Currency preferences and cart functions may use cookies or browser storage. Hosting and security services may process technical request information. Browser controls can restrict storage, but some features may stop working.' },
      { heading: 'Service providers and international processing', body: 'The application uses Supabase for authentication, database and storage, Vercel for hosting, and Razorpay for available payment features. Embedded YouTube content and external social or messaging links may involve their own data processing. Providers may process information outside your country. Their own notices apply to their independent services.' },
      { heading: 'Commerce and support', body: 'Where orders are available, order details, payment references, currency, amounts and necessary delivery addresses support fulfilment and transaction administration. Support communications may contain information you choose to provide. Never email passwords, card credentials or one-time codes.' },
      { heading: 'Retention, security and your choices', body: 'Retention depends on the purpose of processing, account and transaction needs, security, disputes and applicable legal obligations. No fixed deletion timetable is stated here. Account settings support profile changes, avatar removal and password changes. You may contact the operator to request access, correction, deletion, withdrawal of consent where applicable or raise a privacy concern. Rights depend on applicable law; verification may be necessary. No online account-deletion facility or guaranteed response timetable is represented by this notice.' },
      { heading: 'Age and changes', body: 'Membership is intended for people aged 18 or older. If you believe a younger person has registered, contact the operator. Review this notice for changes; applicable legal rights remain unaffected.' },
    ],
  },
  'terms-and-conditions': {
    title: 'Terms and Conditions',
    sections: [
      { heading: 'Operator and eligibility', body: 'Infinity Global Advisory operates EvoLeveX from India for an international audience. You must be at least 18 to register. Membership is currently free; paid resources and merchandise are separate from membership. Availability varies by feature and location.' },
      { heading: 'Your account', body: 'Provide accurate information, protect credentials, and do not use another person’s account or bypass security measures. You are responsible for your own lawful use. Contact support if you suspect unauthorized access.' },
      { heading: 'Content and intellectual property', body: 'Platform materials are protected by applicable intellectual property rights. You may access them for personal use subject to any applicable product licence. Do not redistribute paid resources without permission. You retain rights in your own submissions and permit their display and technical processing as necessary to provide the community features. Submit only material you have permission to share.' },
      { heading: 'Community conduct', body: 'Follow the Community Guidelines. Content may be restricted, removed or moderated and access may be restricted for abuse or security reasons, subject to applicable law. Contact support with concerns about moderation decisions.' },
      { heading: 'Commercial availability', body: 'Digital products and physical merchandise are intended offerings. A listing does not guarantee availability or a right to purchase. Review the price, currency, product format and applicable delivery and purchase conditions before ordering. Specific commercial policies must be established for the relevant offer. Nothing here limits mandatory consumer rights or promises shipping to every country.' },
      { heading: 'Applicable law and disputes', body: 'The operator is based in India. Indian law applies to the extent permitted by applicable law; mandatory protections and rights to competent courts or consumer forums in your jurisdiction remain unaffected. Contact the operator with disputes. Nothing in these terms excludes liability or rights that cannot lawfully be excluded.' },
    ],
  },
  'community-guidelines': {
    title: 'Community Guidelines',
    sections: [
      { heading: 'Build better conversations', body: 'Evo Circle is for constructive discussion of personal growth, relationships, discipline, performance and life strategy. Challenge ideas respectfully. Membership is for adults aged 18 or older.' },
      { heading: 'Protect people and privacy', body: 'Do not post threats, harassment, hatred, private information, non-consensual intimate material, exploitation or encouragement of self-harm. Do not target individuals or groups for abuse.' },
      { heading: 'Contribute responsibly', body: 'No spam, scams, deceptive promotions, impersonation, copyright infringement or dangerous misinformation. Disclose relevant commercial interests. Do not present unqualified advice as professional guidance.' },
      { heading: 'Reports and moderation', body: 'Use report controls for problematic discussions or replies. Moderators may review reports, lock discussions or remove content. Contact support about moderation decisions. Do not retaliate against reporters.' },
    ],
  },
  disclaimer: {
    title: 'Disclaimer',
    sections: [
      { heading: 'Educational information', body: 'EvoLeveX provides general education and reflection, not individualized medical, mental health, legal, investment or financial advice. Consult appropriately qualified professionals for personal decisions.' },
      { heading: 'Decisions and results', body: 'No particular outcome in fitness, relationships, income, wellbeing or personal development is guaranteed. Circumstances differ and information may change. Evaluate information before acting.' },
      { heading: 'Community and external material', body: 'Member contributions reflect their authors’ views. External links and embedded content may have separate terms. Nothing in this notice limits rights or liability that cannot lawfully be excluded.' },
    ],
  },
  contact: {
    title: 'Contact Us',
    sections: [
      { heading: 'General enquiries', body: 'Contact Infinity Global Advisory for EvoLeveX enquiries, account support, privacy requests or purchase concerns. Use the official contact details below. Do not include passwords, payment credentials or sensitive documents in an initial message.' },
      { heading: 'Account and community support', body: 'Use account settings for available profile and security changes, and Evo Circle report controls for community concerns. Include the relevant page or order reference when appropriate.' },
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
