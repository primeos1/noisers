import Layout from "../components/Layout";
import PageHeader from "../components/PageHeader";
import { CLUB_EMAIL, WHATSAPP_URL } from "../lib/contact";

export default function Support() {
  return (
    <Layout>
      <PageHeader eyebrow="Noisers FC" title="App support" />
      <section className="bg-ink">
        <div className="mx-auto max-w-3xl space-y-8 px-5 py-10 text-paper-dim md:px-10 md:py-16">
          <p className="text-base leading-relaxed">
            Need help with the Noisers FC app, squad access, your profile, or notifications? Contact the club and include
            a short description of what happened. Please don’t send your password or squad passcode.
          </p>
          <div className="flex flex-wrap gap-4">
            <a className="rounded-full bg-paper px-5 py-3 font-semibold text-ink" href={`mailto:${CLUB_EMAIL}`}>
              Email {CLUB_EMAIL}
            </a>
            <a className="rounded-full border border-ink-line px-5 py-3 font-semibold text-paper" href={WHATSAPP_URL}>
              Contact on WhatsApp
            </a>
          </div>
          <p className="text-sm">
            For information about data collection or deletion, read our <a className="text-paper underline" href="/privacy">Privacy Policy</a>.
          </p>
        </div>
      </section>
    </Layout>
  );
}
