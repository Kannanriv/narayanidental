import type { Metadata } from "next";
import Link from "next/link";
import { CircleHelp } from "lucide-react";
import { EmptyState } from "@/components/ui/misc";
import { CtaBand, FaqList, JsonLd } from "@/components/site/blocks";
import { PageIntro } from "@/components/site/section";
import { contactLinks, getFaqs, getSiteSettings, groupFaqs } from "@/server/site/queries";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Frequently asked questions",
  description: "Answers about root canals, implants, braces, costs, appointments and payments at Narayani Dental Clinic, Hosur.",
  alternates: { canonical: "/faq" },
};

export default async function FaqPage() {
  const [faqs, settings] = await Promise.all([getFaqs(), getSiteSettings()]);
  const groups = groupFaqs(faqs);
  const links = contactLinks(settings);

  return (
    <>
      {faqs.length > 0 && (
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })),
          }}
        />
      )}
      <PageIntro title="Questions patients ask us" lead="If your question isn't here, call or WhatsApp us. A real person at the front desk will answer.">
        <p className="flex flex-wrap gap-x-5 gap-y-2 font-semibold">
          <a href={links.tel} className="text-peacock underline underline-offset-4">
            Call {settings.phone}
          </a>
          <a href={links.whatsapp} target="_blank" rel="noopener noreferrer" className="text-peacock underline underline-offset-4">
            WhatsApp us
          </a>
        </p>
      </PageIntro>

      <div className="container-page py-12 sm:py-16">
        {groups.length === 0 ? (
          <EmptyState icon={<CircleHelp className="size-8" aria-hidden />} title="FAQs are being written">
            Ask us directly on the <Link href="/contact" className="font-semibold text-peacock underline underline-offset-4">contact page</Link>.
          </EmptyState>
        ) : (
          <div className="grid gap-12 lg:grid-cols-[14rem_1fr] lg:gap-16">
            {groups.length > 1 && (
              <nav aria-label="FAQ topics" className="hidden lg:block">
                <ul className="sticky top-28 space-y-1">
                  {groups.map((g) => (
                    <li key={g.id}>
                      <a href={`#faq-${g.id}`} className="block rounded-lg px-3 py-2 text-[0.95rem] font-medium text-ink-soft hover:bg-mist hover:text-ink">
                        {g.title}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            )}
            <div className={groups.length > 1 ? "space-y-14" : "space-y-14 lg:col-span-2"}>
              {groups.map((g) => (
                <section key={g.id} id={`faq-${g.id}`} aria-labelledby={`faq-${g.id}-h`} className="scroll-mt-28">
                  <h2 id={`faq-${g.id}-h`} className="text-2xl font-semibold sm:text-3xl">
                    {g.title}
                  </h2>
                  <FaqList items={g.items} className="mt-4" />
                </section>
              ))}
            </div>
          </div>
        )}
      </div>
      <CtaBand settings={settings} />
    </>
  );
}
