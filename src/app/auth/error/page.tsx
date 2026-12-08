import Link from 'next/link'
import Image from 'next/image'

export default function AuthenticationErrorPage() {
  return (
    <main className="auth-premium flex flex-1 items-center justify-center bg-zinc-950 px-6 py-16 text-zinc-100">
      <section
        aria-labelledby="authentication-error-title"
        className="auth-premium-card w-full max-w-md border border-white/10 bg-zinc-900/70 p-8 shadow-2xl shadow-black/30 sm:p-10"
      >
        <Link href="/" aria-label="EvoLeveX home" className="auth-brand-link"><Image src="/brand/evolevex-logo.webp" width={48} height={36} alt="" unoptimized className="auth-brand-icon" />EvoLeveX</Link>
        <div className="mt-8 border-l border-amber-400 pl-5">
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-amber-300">
            Access unavailable
          </p>
          <h1
            id="authentication-error-title"
            className="mt-3 text-3xl font-semibold tracking-tight text-white"
          >
            Authentication Error
          </h1>
          <p className="mt-4 text-base leading-7 text-zinc-400">
            This authentication link may have expired, already been used, or is
            invalid. Please return to the application and try again.
          </p>
        </div>
        <div className="mt-8 flex flex-col gap-3">
          <Link href="/auth/login" className="button-primary inline-flex justify-center px-5 py-3 text-sm">Sign in</Link>
          <Link href="/auth/forgot-password" className="button-secondary inline-flex justify-center px-5 py-3 text-sm">Request a new password reset link</Link>
          <Link href="/auth/register" className="text-center text-sm text-amber-300 underline underline-offset-4">Create an account</Link>
        <Link
          href="/"
          className="inline-flex items-center justify-center border border-zinc-700 bg-white px-5 py-3 text-sm font-semibold text-zinc-950 transition-colors hover:bg-zinc-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          Return to EvoLeveX
        </Link>
        </div>
      </section>
    </main>
  );
}
