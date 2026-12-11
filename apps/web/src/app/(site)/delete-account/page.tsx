import Link from 'next/link';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { Breadcrumb, JsonLd } from '@/components/ui';
import { breadcrumbLd, pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Delete your Vigas account',
  description: 'How to delete your Vigas account and data from the app or by email, and what is removed or kept.',
  path: '/delete-account',
});

const steps = [
  'Open the Vigas app and sign in.',
  'Go to Wallet (or open the menu and tap your account).',
  'Tap “Delete account”, read what will be removed, then confirm.',
];

const removed = ['Email address and name', 'Password and every signed-in session', 'All API keys', 'Pending “Sign in with Vigas” codes'];
const kept = [
  'Payment and usage records, without your name or email, for accounting and tax law (up to 7 years)',
  'Reports you sent about AI answers, without your email',
];

export default function DeleteAccountPage() {
  return (
    <>
      <JsonLd
        data={breadcrumbLd([
          { name: 'Home', path: '/' },
          { name: 'Delete account', path: '/delete-account' },
        ])}
      />
      <SiteHeader lang="en" />
      <main id="main" className="wrap" style={{ maxWidth: 880, paddingBottom: 96 }}>
        <Breadcrumb lang="en" items={[{ name: 'Home', href: '/' }, { name: 'Delete account' }]} style={{ paddingTop: 28 }} />
        <header style={{ padding: '24px 0 32px', borderBottom: '1px solid var(--vg-line)' }}>
          <div className="lbl">§ Account · Vigas app and website</div>
          <h1 className="sf" style={{ fontSize: 'clamp(40px,5.4vw,64px)', lineHeight: 0.98, letterSpacing: '-.03em', fontWeight: 400, margin: '14px 0 12px' }}>
            Delete your <em className="hi">account</em>
          </h1>
          <p style={{ margin: 0, color: 'var(--vg-ink2)', fontSize: 17, maxWidth: 640 }}>
            You can delete your Vigas account yourself, at any time, from the app. Deletion takes effect at once and cannot be undone.
          </p>
        </header>

        <section style={{ paddingTop: 32 }}>
          <h2 className="sf" style={{ fontSize: 28, fontWeight: 400, margin: '0 0 12px' }}>In the app</h2>
          <ol style={{ margin: 0, paddingInlineStart: 22, color: 'var(--vg-ink2)', fontSize: 16, lineHeight: 1.8 }}>
            {steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </section>

        <section style={{ paddingTop: 28 }}>
          <h2 className="sf" style={{ fontSize: 28, fontWeight: 400, margin: '0 0 12px' }}>By email</h2>
          <p style={{ margin: 0, color: 'var(--vg-ink2)', fontSize: 16, lineHeight: 1.7 }}>
            No access to the app? Write to <a href="mailto:privacy@vigas.app?subject=Delete%20my%20Vigas%20account">privacy@vigas.app</a> from the email
            address of your account with the subject “Delete my Vigas account”. We delete it within 30 days and confirm by email.
          </p>
        </section>

        <section style={{ paddingTop: 28, display: 'grid', gap: 24, gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' }}>
          <div>
            <h2 className="sf" style={{ fontSize: 24, fontWeight: 400, margin: '0 0 10px' }}>Deleted at once</h2>
            <ul style={{ margin: 0, paddingInlineStart: 20, color: 'var(--vg-ink2)', lineHeight: 1.8 }}>
              {removed.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="sf" style={{ fontSize: 24, fontWeight: 400, margin: '0 0 10px' }}>Kept, without your identity</h2>
            <ul style={{ margin: 0, paddingInlineStart: 20, color: 'var(--vg-ink2)', lineHeight: 1.8 }}>
              {kept.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </div>
        </section>

        <p style={{ marginTop: 28, color: 'var(--vg-ink2)', fontSize: 15, lineHeight: 1.7 }}>
          Remaining credit is forfeited when the account is deleted. Chats saved in the app live only on your phone; uninstalling the app removes them.
        </p>

        <section dir="rtl" lang="fa" className="fa-ui" style={{ marginTop: 40, paddingTop: 24, borderTop: '1px solid var(--vg-line)' }}>
          <h2 style={{ fontSize: 22, fontWeight: 600, margin: '0 0 10px' }}>حذف حساب ویگاس</h2>
          <p style={{ margin: 0, color: 'var(--vg-ink2)', fontSize: 16, lineHeight: 1.9 }}>
            در اپ ویگاس وارد شوید، به «کیف پول» بروید و «حذف حساب» را بزنید. ایمیل، نام، رمز عبور، نشست‌ها و کلیدهای API فوراً پاک می‌شوند و
            سوابق پرداخت بدون نام و ایمیل نگه داشته می‌شوند. بدون دسترسی به اپ، از ایمیل حساب خود به privacy@vigas.app بنویسید.
          </p>
        </section>

        <nav aria-label="Related pages" style={{ marginTop: 40, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Link href="/privacy" className="tag">
            Privacy Policy
          </Link>
          <Link href="/terms" className="tag">
            Terms of Service
          </Link>
        </nav>
      </main>
      <SiteFooter lang="en" />
    </>
  );
}
