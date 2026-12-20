import { ArrowRight, CheckCircle2, Package, ShieldCheck, Truck } from 'lucide-react';
import { PlanId } from '../data/northstarData';

interface HeroProps {
  onSelectPlan: (planId: PlanId) => void;
}

export function Hero({ onSelectPlan }: HeroProps) {
  return (
    <section className="relative overflow-hidden bg-northstar-hero pt-12 pb-20 lg:pt-16 lg:pb-24 border-b border-slate-200/70">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 grid lg:grid-cols-12 gap-12 items-center">
        {/* Left Content */}
        <div className="lg:col-span-6 space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#eaf5fc] border border-[#cbe7f9] px-4 py-1.5 text-xs sm:text-sm font-semibold text-[#081c30]">
            <span className="h-2 w-2 rounded-full bg-[#fbb018]" />
            <span>100% Minnesota-Made</span>
            <span className="text-slate-400">•</span>
            <span className="text-[#3d9be0]">Food &amp; Non-Alcoholic Only</span>
          </div>

          <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-extrabold tracking-tight leading-[1.05] text-[#081c30]">
            Minnesota Treats,{' '}
            <span className="relative inline-block">
              <span className="relative z-10">Delivered Monthly.</span>
              <span
                aria-hidden="true"
                className="absolute bottom-1 left-0 right-0 h-3 bg-[#fbb018]/45 -z-0 rounded-full"
              />
            </span>
          </h1>

          <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
            Curated shelf-stable snacks, sweets, and small-batch coffee or tea crafted by licensed
            Minnesota makers—weighed under 2 lb with a Maker Story Card and Lower-48 shipping
            built right in.
          </p>

          <div className="flex flex-wrap items-center gap-3.5 pt-1">
            <button
              type="button"
              onClick={() => onSelectPlan('monthly')}
              className="inline-flex items-center gap-2 bg-[#081c30] hover:bg-[#0f2c47] text-white font-bold px-7 py-4 rounded-full shadow-lg shadow-[#081c30]/15 transition-all hover:-translate-y-0.5 cursor-pointer"
            >
              Preorder Monthly — $55/mo
              <ArrowRight className="w-4 h-4 text-[#fbb018]" />
            </button>

            <a
              href="#sample-crates"
              className="inline-flex items-center gap-2 bg-white hover:bg-slate-50 border border-slate-200 text-[#081c30] font-semibold px-6 py-4 rounded-full shadow-xs transition-all"
            >
              <Package className="w-4 h-4 text-[#3d9be0]" />
              See Sample Crates
            </a>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs sm:text-sm font-medium text-slate-600 pt-1">
            <span className="inline-flex items-center gap-1.5">
              <Truck className="w-4 h-4 text-[#3d9be0]" />
              Lower-48 shipping included
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-[#3d9be0]" />
              Cancel anytime
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#fbb018]" />
              Stripe checkout
            </span>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200/90 p-4 shadow-xs text-xs sm:text-sm text-slate-600 leading-relaxed max-w-xl">
            <span className="font-bold text-[#081c30]">Transparent Launch Schedule:</span> First
            crates ship in <span className="font-bold text-[#081c30]">February 2027</span> once
            Minnesota food-handler licensing and commissary packing are finalized (not Christmas
            2026 delivery). Full refund guaranteed if dates shift.
          </div>
        </div>

        {/* Right Modern Bento Media Card */}
        <div className="lg:col-span-6 relative">
          <div className="relative rounded-[2rem] overflow-hidden border border-slate-200/80 shadow-2xl shadow-[#081c30]/10 bg-white p-2.5">
            <div className="relative rounded-[1.5rem] overflow-hidden">
              <img
                src="/images/hero-crate.jpg"
                alt="Open Northstar Crate filled with Minnesota-made snacks, chocolate, coffee, lefse chips, honey lollipops, and Maker Story Card"
                className="w-full h-[380px] sm:h-[460px] object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#081c30]/75 via-transparent to-transparent" />

              {/* Floating Top-Right Brand Pill */}
              <div className="hidden sm:flex items-center gap-2.5 absolute top-4 right-4 bg-white/95 backdrop-blur-md rounded-2xl p-2 pr-4 shadow-lg border border-slate-200/70">
                <img
                  src="/images/logo.png"
                  alt="Northstar Crate"
                  className="h-10 w-10 object-contain"
                />
                <div className="text-xs leading-tight">
                  <span className="block font-bold text-[#081c30]">100% Edible</span>
                  <span className="text-slate-500">Zero merch fillers</span>
                </div>
              </div>

              {/* Bottom Info Bar */}
              <div className="absolute bottom-4 left-4 right-4 flex flex-wrap items-center justify-between gap-3">
                <div className="bg-white/95 backdrop-blur-md rounded-2xl px-4 py-3 shadow-md">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#3d9be0]">
                    Monthly Crate • $55 Shipped
                  </p>
                  <p className="text-sm font-semibold text-[#081c30]">
                    4–5 MN treats + Story Card • ≤ 2.0 lb
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectPlan('gift-crate')}
                  className="bg-[#fbb018] hover:bg-[#fcc245] text-[#081c30] text-xs font-bold px-4 py-3 rounded-full shadow-md transition-transform hover:scale-105 cursor-pointer"
                >
                  Or Send $79 Gift Crate →
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
