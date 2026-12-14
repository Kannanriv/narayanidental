import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import mirror from "@/assets/home/about-mirror.jpg";
import exam from "@/assets/home/about-exam.jpg";
import smile from "@/assets/home/about-smile.jpg";
import { AccentText } from "./accent";
import { Reveal } from "./reveal";

const photo = "relative overflow-hidden rounded-[1.25rem] shadow-[0_24px_50px_-28px_rgb(28_39_64/0.45)]";

/**
 * About us: a short centred message with three photos scattered around it (left, top right, below) and one number.
 * On phones the photos fall into a simple grid under the text.
 */
export function AboutIntro({ stat }: { stat: { value: string; label: string } | null }) {
  return (
    <section aria-labelledby="about-heading" className="overflow-x-clip py-20 sm:py-28">
      <div className="container-page lg:grid lg:min-h-[44rem] lg:grid-cols-[1fr_1.35fr_1fr] lg:grid-rows-[auto_auto] lg:gap-x-10">
        {/* Centre: the message */}
        <Reveal className="text-center lg:col-start-2 lg:row-start-1 lg:pt-6">
          <p className="flex items-center justify-center gap-3 text-sm font-medium text-[#c46a2e]">
            <span className="h-px w-12 bg-gradient-to-r from-transparent to-[#c46a2e]/50" aria-hidden />
            (about us)
            <span className="h-px w-12 bg-gradient-to-l from-transparent to-[#c46a2e]/50" aria-hidden />
          </p>
          <h2 id="about-heading" className="mx-auto mt-4 max-w-[16ch] text-balance font-display text-4xl font-semibold leading-[1.05] tracking-[-0.035em] text-ink sm:text-[3.25rem]">
            <AccentText text="A calmer way to *care for your teeth*" />
          </h2>
          <p className="mx-auto mt-5 max-w-md leading-relaxed text-ink-soft">
            Specialists for root canals and implants, a gentle team for everyday check-ups, and every option explained before we begin.
          </p>
          <Link
            href="/book"
            className="group mt-8 inline-flex h-12 items-center gap-3 rounded-full bg-ink pl-6 pr-5 font-semibold text-white transition-colors hover:bg-ink-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            Book a visit
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
          </Link>
        </Reveal>

        {/* Left photo, vertically centred */}
        <Reveal delay={80} className={`${photo} mt-12 hidden aspect-[4/5] lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:mt-0 lg:block lg:self-center`}>
          <Image src={mirror} alt="A patient smiling at her new smile in a hand mirror" fill sizes="(min-width: 1024px) 22rem, 50vw" placeholder="blur" className="object-cover" />
        </Reveal>

        {/* Right column: tall photo, then the number */}
        <div className="hidden lg:col-start-3 lg:row-span-2 lg:row-start-1 lg:flex lg:flex-col lg:justify-between lg:gap-10">
          <Reveal delay={160} className={`${photo} aspect-[18/25]`}>
            <Image src={exam} alt="A dentist checking teeth with a small mirror" fill sizes="22rem" placeholder="blur" className="object-cover" />
          </Reveal>
          {stat && (
            <Reveal delay={240}>
              <p className="font-display text-5xl font-semibold tracking-[-0.04em] text-ink">{stat.value}</p>
              <p className="mt-1 text-sm text-ink-soft">{stat.label}</p>
            </Reveal>
          )}
        </div>

        {/* Below the message, nudged right */}
        <Reveal delay={200} className={`${photo} hidden aspect-[11/6.4] lg:col-start-2 lg:row-start-2 lg:mt-14 lg:block lg:w-[86%] lg:justify-self-end`}>
          <Image src={smile} alt="Close-up of a healthy, bright smile" fill sizes="30rem" placeholder="blur" className="object-cover" />
        </Reveal>

        {/* Phones and tablets: a tidy grid */}
        <div className="mt-12 grid grid-cols-2 gap-3 lg:hidden">
          <div className={`${photo} aspect-[4/5]`}>
            <Image src={mirror} alt="A patient smiling at her new smile in a hand mirror" fill sizes="50vw" placeholder="blur" className="object-cover" />
          </div>
          <div className={`${photo} aspect-[4/5]`}>
            <Image src={exam} alt="A dentist checking teeth with a small mirror" fill sizes="50vw" placeholder="blur" className="object-cover" />
          </div>
          <div className={`${photo} col-span-2 aspect-[11/6.4]`}>
            <Image src={smile} alt="Close-up of a healthy, bright smile" fill sizes="100vw" placeholder="blur" className="object-cover" />
          </div>
          {stat && (
            <div className="col-span-2 mt-4 text-center">
              <p className="font-display text-4xl font-semibold tracking-[-0.04em] text-ink">{stat.value}</p>
              <p className="mt-1 text-sm text-ink-soft">{stat.label}</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
