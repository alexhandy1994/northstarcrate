import { Check, Info, ShieldCheck, Truck } from 'lucide-react';
import { BOX_PLANS, PlanId } from '../data/northstarData';

interface PricingPlansProps {
  onSelectPlan: (planId: PlanId) => void;
}

export function PricingPlans({ onSelectPlan }: PricingPlansProps) {
  return (
    <section id="pricing" className="py-20 bg-[#f4f8fc] border-y border-slate-200/70">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#3d9be0] mb-2">
            Simple, Honest Pricing
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#081c30] mb-3">
            Choose your Northstar Crate plan.
          </h2>
          <p className="text-slate-600 text-sm sm:text-base">
            Every tier includes Lower-48 shipping, 100% shelf-stable Minnesota food &amp;
            non-alcoholic drinks, and a printed Maker Story Card.
          </p>
        </div>

        <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-6 items-stretch">
          {BOX_PLANS.map((plan) => {
            const isFeatured = Boolean(plan.featured);
            return (
              <div
                key={plan.id}
                className={`relative rounded-3xl p-7 flex flex-col justify-between transition-all ${
                  isFeatured
                    ? 'bg-[#081c30] text-white shadow-2xl ring-2 ring-[#fbb018]'
                    : 'bg-white text-[#081c30] border border-slate-200/90 shadow-xs hover:shadow-lg hover:border-[#67b7eb]'
                }`}
              >
                <div>
                  <div className="min-h-[28px] mb-3">
                    {plan.badge && (
                      <span
                        className={`inline-block text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full ${
                          isFeatured
                            ? 'bg-[#fbb018] text-[#081c30]'
                            : 'bg-[#eaf5fc] text-[#3d9be0]'
                        }`}
                      >
                        {plan.badge}
                      </span>
                    )}
                  </div>

                  <h3 className="font-display text-2xl font-bold">{plan.name}</h3>
                  <p className={`text-xs mt-1 ${isFeatured ? 'text-slate-300' : 'text-slate-500'}`}>
                    {plan.cadence}
                  </p>

                  <div className="mt-5 mb-4 flex items-baseline gap-1.5">
                    <span className="font-display text-4xl font-extrabold">${plan.price}</span>
                    <span
                      className={`text-xs font-semibold ${
                        isFeatured ? 'text-[#fbb018]' : 'text-[#3d9be0]'
                      }`}
                    >
                      {plan.id === 'monthly' ? '/ month' : 'one-time'}
                    </span>
                  </div>

                  <div
                    className={`rounded-2xl px-3.5 py-2.5 text-xs font-semibold mb-4 flex items-center justify-between ${
                      isFeatured
                        ? 'bg-white/10 text-white'
                        : 'bg-[#f4f8fc] text-[#081c30] border border-slate-200/70'
                    }`}
                  >
                    <span>{plan.itemCount}</span>
                    <span className="opacity-75">{plan.weightLabel}</span>
                  </div>

                  <p
                    className={`text-xs leading-relaxed mb-5 ${
                      isFeatured ? 'text-slate-300' : 'text-slate-600'
                    }`}
                  >
                    {plan.description}
                  </p>

                  <ul className="space-y-2.5 text-xs mb-7">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <Check
                          className={`w-4 h-4 shrink-0 mt-0.5 ${
                            isFeatured ? 'text-[#fbb018]' : 'text-[#3d9be0]'
                          }`}
                        />
                        <span className={isFeatured ? 'text-slate-100' : 'text-slate-700'}>
                          {feat}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectPlan(plan.id)}
                  className={`w-full py-3.5 px-4 rounded-full font-bold text-sm transition-all cursor-pointer ${
                    isFeatured
                      ? 'bg-[#fbb018] hover:bg-[#fcc245] text-[#081c30] shadow-lg'
                      : 'bg-[#081c30] hover:bg-[#0f2c47] text-white'
                  }`}
                >
                  {plan.ctaLabel}
                </button>
              </div>
            );
          })}
        </div>

        <div className="mt-10 grid md:grid-cols-2 gap-6">
          <div className="rounded-3xl bg-white border border-slate-200/80 p-6 flex items-start gap-4">
            <div className="w-10 h-10 rounded-2xl bg-[#eaf5fc] flex items-center justify-center shrink-0 text-[#3d9be0]">
              <Info className="w-5 h-5" />
            </div>
            <div className="text-xs sm:text-sm space-y-1.5 text-slate-600">
              <h4 className="font-bold text-[#081c30]">
                100% edible food crates—delivered every month
              </h4>
              <p className="leading-relaxed">
                Unlike bi-monthly gift boxes padded with apparel or bath goods, Northstar Crate
                ships <strong>every month</strong> with 100% shelf-stable Minnesota food &amp;
                non-alcoholic drinks—plus the option for a fuller $79 one-time gift crate.
              </p>
            </div>
          </div>

          <div className="rounded-3xl bg-[#081c30] text-white p-6 flex items-start gap-4">
            <div className="w-10 h-10 rounded-2xl bg-[#fbb018]/15 flex items-center justify-center shrink-0 text-[#fbb018]">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="text-xs sm:text-sm space-y-1.5 text-slate-300">
              <h4 className="font-bold text-white flex items-center gap-2">
                Preorder Ship Window &amp; Refund Guarantee
                <Truck className="w-4 h-4 text-[#67b7eb]" />
              </h4>
              <p className="leading-relaxed">
                First boxes ship in <strong className="text-white">February 2027</strong> at the
                earliest once Minnesota food-handler licensing and commissary packing are complete
                (not a Christmas 2026 delivery). Full refund guaranteed if dates slip.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
