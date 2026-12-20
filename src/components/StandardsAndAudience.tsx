import {
  Ban,
  HeartHandshake,
  MapPin,
  PackageCheck,
  Scale,
  ShieldCheck,
  Sparkles,
  SunSnow,
} from 'lucide-react';

const AUDIENCES = [
  {
    icon: MapPin,
    eyebrow: 'Minnesota Expats',
    title: 'A Monthly Taste of Home',
    description:
      'Living out of state and missing crisp lefse chips, Duluth-style popcorn, northern honey, and hometown roasters? Get a curated care package delivered monthly.',
    accent: 'bg-[#eaf5fc] text-[#3d9be0]',
  },
  {
    icon: Sparkles,
    eyebrow: 'Curious Food Lovers',
    title: 'Small-Batch Regional Discovery',
    description:
      'Explore hyper-local makers from Fergus Falls to Saint Paul you will never spot at a regular grocery store—paired with each maker’s story card.',
    accent: 'bg-[#fef6e2] text-[#e09600]',
  },
  {
    icon: HeartHandshake,
    eyebrow: 'Thoughtful Gift Buyers',
    title: 'Zero Filler, All Flavor',
    description:
      'Skip souvenir baskets padded with mugs and magnets. Send a 100% edible $79 Gift Crate or a prepaid 3- or 6-month subscription.',
    accent: 'bg-slate-100 text-[#081c30]',
  },
];

const STANDARDS = [
  {
    icon: PackageCheck,
    title: 'Food & Non-Alcoholic Only',
    detail:
      'Every dollar goes into snacks, sweets, coffee, tea, or craft soda—never souvenir trinkets. Strictly alcohol-free and kombucha-free.',
  },
  {
    icon: MapPin,
    title: 'Licensed Minnesota Makers',
    detail:
      'Sourced exclusively from commercially licensed Minnesota food businesses across the Twin Cities, North Shore, and Greater Minnesota.',
  },
  {
    icon: Scale,
    title: 'Weighed ≤ 2 lb Monthly',
    detail:
      'Our $55 monthly box stays at or under 2.0 lb packed so Lower-48 USPS Ground Advantage shipping stays built into the price.',
  },
  {
    icon: SunSnow,
    title: 'Shelf-Stable & Transit-Smart',
    detail:
      'Every treat lasts 2–12+ months at room temperature with zero cold packs required and seasonal melt protection.',
  },
  {
    icon: ShieldCheck,
    title: 'Twin Cities Commissary Packed',
    detail:
      'Sealed goods are stored and packed cleanly inside a licensed Twin Cities commissary kitchen under Minnesota food-handler standards.',
  },
  {
    icon: Ban,
    title: 'Transparent Pricing',
    detail:
      '$55 monthly, $79 fuller gift crate, $165 3-month, or $330 6-month—Lower-48 shipping included with zero surprise checkout fees.',
  },
];

export function StandardsAndAudience() {
  return (
    <section id="standards" className="py-20 bg-white">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-20">
        {/* Who It's Built For */}
        <div>
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#3d9be0] mb-2">
              Built for Nationwide Shipping
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#081c30]">
              Who opens a Northstar Crate?
            </h2>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {AUDIENCES.map((aud) => {
              const Icon = aud.icon;
              return (
                <div
                  key={aud.eyebrow}
                  className="rounded-3xl p-7 bg-[#f8fbfd] border border-slate-200/80 hover:border-[#67b7eb] hover:shadow-lg hover:shadow-slate-200/50 transition-all"
                >
                  <div
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center mb-5 ${aud.accent}`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#3d9be0] mb-1">
                    {aud.eyebrow}
                  </p>
                  <h3 className="font-display text-xl font-bold text-[#081c30] mb-2.5">
                    {aud.title}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{aud.description}</p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Modern Bento Guardrails */}
        <div className="rounded-[2.25rem] bg-northstar-dark text-white p-8 sm:p-12 shadow-xl">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10 pb-8 border-b border-white/10">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#fbb018] mb-2">
                Our Curation Standards
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold">
                Six rules behind every crate.
              </h2>
            </div>
            <p className="text-sm text-slate-300 max-w-md">
              Engineered for authentic flavor, shelf stability, food safety, and nationwide
              shipping efficiency.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {STANDARDS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl bg-white/[0.05] border border-white/10 p-5 space-y-2.5 hover:bg-white/[0.08] transition-colors"
                >
                  <div className="inline-flex items-center gap-2.5 text-[#fbb018] font-semibold">
                    <Icon className="w-5 h-5 shrink-0" />
                    <h3 className="font-display text-lg text-white">{item.title}</h3>
                  </div>
                  <p className="text-sm text-slate-300 leading-relaxed">{item.detail}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
