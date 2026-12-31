import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function AboutPage() {
  const { meta } = useAuth();
  const siteName = meta.settings?.site_name || 'Diploma with Avii';

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <Link to="/" className="mb-4 inline-flex items-center gap-1.5 text-xs font-bold text-blue-900">
        <ArrowLeft className="h-4 w-4" /> Back to Home
      </Link>
      <article className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 text-sm leading-relaxed text-slate-700 shadow-sm">
        <h1 className="text-2xl font-extrabold text-slate-900">About {siteName}</h1>
        <p>
          {siteName} is an independent educational portal created to help UP Polytechnic (BTEUP)
          students find Previous Year Question Papers (PYQs), handwritten revision notes, and
          solved study material organized cleanly by branch and semester.
        </p>
        <p>
          <strong>Disclaimer:</strong> This website is not an official portal of the Board of
          Technical Education, Uttar Pradesh (BTEUP). For official notifications, exam forms, and
          results, students should always visit{' '}
          <span className="font-semibold text-slate-900">bteup.ac.in</span>.
        </p>
      </article>
    </main>
  );
}

export function PrivacyPolicyPage() {
  const { meta } = useAuth();
  const siteName = meta.settings?.site_name || 'Diploma with Avii';

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <Link to="/" className="mb-4 inline-flex items-center gap-1.5 text-xs font-bold text-blue-900">
        <ArrowLeft className="h-4 w-4" /> Back to Home
      </Link>
      <article className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 text-sm leading-relaxed text-slate-700 shadow-sm">
        <h1 className="text-2xl font-extrabold text-slate-900">Privacy Policy</h1>
        <p>
          {siteName} collects only basic account details (name, email, optional mobile number,
          branch, and semester) so students can access purchased notes and verify UPI payments.
        </p>
        <p>
          When ads are enabled, third-party ad networks (such as Google AdSense) may use cookies to
          display relevant ads. We never sell student personal contact information to third parties.
        </p>
      </article>
    </main>
  );
}

export function TermsRefundPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <Link to="/" className="mb-4 inline-flex items-center gap-1.5 text-xs font-bold text-blue-900">
        <ArrowLeft className="h-4 w-4" /> Back to Home
      </Link>
      <article className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 text-sm leading-relaxed text-slate-700 shadow-sm">
        <h1 className="text-2xl font-extrabold text-slate-900">Terms & Refund Policy</h1>
        <p>
          All paid study materials are digital PDF products with a free sample preview available
          before purchase. Once a digital PDF is unlocked, orders are generally non-refundable.
        </p>
        <p>
          If a UPI payment is deducted and your material is not unlocked or a duplicate payment
          occurred, contact support with your Order ID and UTR number for resolution within 24–48
          hours. Redistribution or public re-uploading of paid notes is prohibited.
        </p>
      </article>
    </main>
  );
}
