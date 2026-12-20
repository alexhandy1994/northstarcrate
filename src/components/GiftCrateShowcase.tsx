import { ArrowRight, Check, Gift, Scale } from 'lucide-react';
import { PlanId } from '../data/northstarData';

interface GiftCrateShowcaseProps {
  onSelectPlan: (planId: PlanId) => void;
}

export function GiftCrateShowcase({ onSelectPlan }: GiftCrateShowcaseProps) {
  return (
    <section id="gift-crate" className="py-20 bg-white">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="rounded-[2.25rem] overflow-hidden bg-northstar-dark text-white shadow-2xl grid lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-6 relative min-h-[320px] lg:min-h-[480px]">
            <img
              src="/images/gift-crate.jpg"
              alt="Deluxe $79 Northstar Gift Crate with root beer, granola, marshmallows, meat sticks, chocolate bars, tea tin, and Warm Wishes gift note"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t lg:bg-gradient-to-r from-[#081c30]/45 via-transparent to-transparent" />
            <div className="absolute top-5 left-5 inline-flex items-center gap-2 rounded-full bg-white/95 backdrop-blur-md px-4 py-1.5 text-xs font-bold text-[#081c30] shadow-md">
              <Gift className="w-3.5 h-3.5 text-[#fbb018]" />
              2–3 lb Fuller Gift Assortment
            </div>
          </div>

          <div className="lg:col-span-6 p-8 sm:p-12 flex flex-col justify-center space-y-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#67b7eb] mb-2">
                Two Distinct Formats
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold leading-tight">
                Sending a one-time gift? Meet the $79 Gift Crate.
              </h2>
            </div>

            <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
              Our $55 monthly box stays light at 2 lb or under so nationwide shipping stays built
              into the price. When you want to send a fuller, one-time Minnesota care package, our{' '}
              <strong className="text-white">$79 Gift Crate</strong> steps up to{' '}
              <strong className="text-white">2–3 lb</strong> with room for heavier favorites.
            </p>

            <ul className="space-y-3 text-sm text-slate-100">
              {[
                '6–7 Minnesota-made treats (vs. 4–5 lighter items monthly)',
                'Room for 10–12 oz coffee or granola bags & craft soda cans',
                'Personalized printed gift note included inside',
                'One-time purchase—zero subscription or auto-renewal',
                'Lower-48 USPS shipping built into the $79 price',
              ].map((point) => (
                <li key={point} className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#fbb018] shrink-0 mt-0.5" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>

            <div className="pt-2 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onSelectPlan('gift-crate')}
                className="inline-flex items-center gap-2 bg-[#fbb018] hover:bg-[#fcc245] text-[#081c30] font-bold px-6 py-3.5 rounded-full shadow-lg transition-all hover:-translate-y-0.5 cursor-pointer"
              >
                Preorder Gift Crate — $79
                <ArrowRight className="w-4 h-4" />
              </button>
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-300">
                <Scale className="w-4 h-4 text-[#67b7eb]" />
                Ships Feb 2027 • Refund guarantee
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
