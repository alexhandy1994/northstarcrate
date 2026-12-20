import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { PlanId, SAMPLE_ASSORTMENTS } from '../data/northstarData';

interface SampleAssortmentsProps {
  onSelectAssortment: (assortmentTitle: string, recommendedPlan: PlanId) => void;
}

export function SampleAssortments({ onSelectAssortment }: SampleAssortmentsProps) {
  const [activeTabId, setActiveTabId] = useState<string>(SAMPLE_ASSORTMENTS[0].id);

  const displayedAssortment =
    SAMPLE_ASSORTMENTS.find((a) => a.id === activeTabId) ?? SAMPLE_ASSORTMENTS[0];
  const recommendedPlan: PlanId =
    displayedAssortment.id === 'gift-crate-deluxe' ? 'gift-crate' : 'monthly';

  return (
    <section id="sample-crates" className="py-20 bg-[#f4f8fc] border-y border-slate-200/70">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#3d9be0] mb-2">
              Curated Monthly Lineups
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#081c30] mb-3">
              Preview our sample Minnesota crates.
            </h2>
            <p className="text-slate-600 leading-relaxed">
              We craft distinct assortments each month so you can explore different flavors across
              the state—pick your favorite style right at checkout.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onSelectAssortment(displayedAssortment.title, recommendedPlan)}
            className="inline-flex items-center gap-2 self-start lg:self-auto bg-[#081c30] hover:bg-[#0f2c47] text-white font-semibold text-sm px-5 py-3 rounded-full shadow-sm transition-all cursor-pointer"
          >
            Preorder {displayedAssortment.title}
            <ArrowRight className="w-4 h-4 text-[#fbb018]" />
          </button>
        </div>

        {/* Assortment Selector Pills */}
        <div className="flex flex-wrap gap-2 mb-6">
          {SAMPLE_ASSORTMENTS.map((assortment) => {
            const isActive = assortment.id === displayedAssortment.id;
            return (
              <button
                key={assortment.id}
                type="button"
                onClick={() => setActiveTabId(assortment.id)}
                className={`px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#081c30] text-white shadow-sm'
                    : 'bg-white text-slate-600 hover:text-[#081c30] border border-slate-200/80'
                }`}
              >
                {assortment.title}
              </button>
            );
          })}
        </div>

        {/* Active Sample Lineup Card */}
        <div className="rounded-3xl bg-white border border-slate-200/80 p-6 sm:p-8 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-5 mb-6 border-b border-slate-100">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-widest text-[#3d9be0]">
                Sample Assortment • {displayedAssortment.packedWeight}
              </span>
              <h3 className="font-display text-2xl font-bold text-[#081c30] mt-1">
                {displayedAssortment.title}
              </h3>
              <p className="text-sm text-slate-500">{displayedAssortment.subtitle}</p>
            </div>
            <span className="rounded-full bg-[#fef6e2] border border-[#fbb018]/30 px-3.5 py-1 text-xs font-semibold text-[#081c30]">
              + Printed Maker Story Card
            </span>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {displayedAssortment.items.map((item) => (
              <div
                key={item.name}
                className="rounded-2xl bg-[#f8fbfd] border border-slate-200/70 p-4 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#3d9be0]">
                    {item.category}
                  </span>
                  <span className="text-[11px] font-medium text-slate-500">
                    {item.weightHint}
                  </span>
                </div>
                <h4 className="font-semibold text-[#081c30] text-sm">{item.name}</h4>
                <p className="text-xs font-semibold text-[#e09600]">
                  {item.maker} • {item.town}
                </p>
                <p className="text-xs text-slate-600 leading-relaxed pt-1">{item.note}</p>
              </div>
            ))}
          </div>

          <p className="mt-5 text-[11px] text-slate-500 leading-relaxed">
            * Illustrative sample lineup showing the style, weight, and variety of licensed
            Minnesota treats curated for each assortment.
          </p>
        </div>
      </div>
    </section>
  );
}
