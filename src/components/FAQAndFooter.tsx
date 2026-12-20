import { useState } from 'react';
import { ChevronDown, Mail, MapPin, ShieldCheck, Store } from 'lucide-react';

interface FAQAndFooterProps {
  onGoToCheckout: () => void;
  onOpenVendorModal: () => void;
}

const FAQS = [
  {
    q: 'When will my first Northstar Crate ship?',
    a: 'We are taking preorders now for a February 2027 launch at the earliest. First crates ship once our Minnesota Department of Agriculture food-handler license and Twin Cities commissary packing schedule are finalized. This is not a Christmas 2026 delivery. If our ship date shifts, we email every buyer immediately with a full refund option.',
  },
  {
    q: 'Is shipping really included in the $55, $79, $165, and $330 prices?',
    a: 'Yes! Lower-48 US shipping via USPS Ground Advantage is built directly into every plan. Keeping our monthly box at 2 lb or under packed is how we keep nationwide shipping included with zero surprise fees at checkout.',
  },
  {
    q: 'What is the difference between the $55 monthly box and the $79 Gift Crate?',
    a: 'The $55 monthly box holds 4–5 lighter shelf-stable items (≤ 2 lb packed total) built for affordable monthly shipping. The $79 One-Time Gift Crate steps up to a fuller 2–3 lb box with 6–7 items—giving us room for heavier treats like 10–12 oz bags of coffee or granola and a can of Minnesota craft soda, plus a personalized gift note.',
  },
  {
    q: 'Are there any non-food items, refrigerated foods, or alcohol?',
    a: 'Never. Every Northstar Crate is 100% edible food and non-alcoholic beverages. We do not pad boxes with mugs or T-shirts, we never ship refrigerated/frozen items, and we stay strictly alcohol-free (including skipping kombucha so warm transit never raises ABV).',
  },
  {
    q: 'Does everyone receive the exact same box each month?',
    a: 'We curate multiple distinct assortments each month so different subscribers receive treats tailored to their preferences—and you can select your preferred assortment style directly during checkout.',
  },
  {
    q: 'How do Stripe card payments, cancellations, and prepaid gifts work?',
    a: 'All credit and debit card checkouts are processed securely via Stripe. The $55 monthly subscription can be paused or canceled anytime once shipments begin. The 3-Month ($165) and 6-Month ($330) prepaid gifts are billed once upfront, ship one box per month, and stop automatically with no surprise renewal.',
  },
];

export function FAQAndFooter({ onGoToCheckout, onOpenVendorModal }: FAQAndFooterProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <>
      <section id="faq" className="py-20 bg-[#f4f8fc] border-t border-slate-200/70">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-12">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#3d9be0] mb-2">
              Questions &amp; Answers
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#081c30]">
              Everything to know before you checkout
            </h2>
          </div>

          <div className="space-y-3">
            {FAQS.map((item, idx) => {
              const isOpen = openIndex === idx;
              return (
                <div
                  key={item.q}
                  className="rounded-2xl bg-white border border-slate-200/80 overflow-hidden shadow-2xs"
                >
                  <button
                    type="button"
                    onClick={() => setOpenIndex(isOpen ? null : idx)}
                    className="w-full px-6 py-5 text-left flex items-center justify-between gap-4 cursor-pointer"
                  >
                    <span className="font-display font-bold text-base sm:text-lg text-[#081c30]">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`w-5 h-5 text-[#3d9be0] shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-5 text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <footer className="bg-[#051322] text-white pt-16 pb-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="rounded-[2rem] bg-northstar-dark border border-white/10 p-8 sm:p-10 mb-14 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#fbb018]">
                Winter 2027 Launch Batch
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold">
                Reserve your February 2027 Northstar Crate today.
              </h2>
              <p className="text-sm text-slate-300">
                First-batch crates are sized directly to preorders. Lower-48 shipping included,
                backed by secure Stripe checkout and a full-refund guarantee.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <button
                type="button"
                onClick={onGoToCheckout}
                className="bg-[#fbb018] hover:bg-[#fcc245] text-[#081c30] font-bold px-7 py-3.5 rounded-full shadow-lg transition-transform hover:-translate-y-0.5 cursor-pointer"
              >
                Preorder Now
              </button>
              <button
                type="button"
                onClick={onOpenVendorModal}
                className="bg-white/10 hover:bg-white/15 border border-white/15 text-white font-semibold px-5 py-3.5 rounded-full transition-colors cursor-pointer"
              >
                Maker Inquiries
              </button>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8 pb-10 border-b border-white/10 text-sm">
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <div className="bg-white rounded-xl p-1.5 shrink-0">
                  <img
                    src="/images/logo.png"
                    alt="Northstar Crate"
                    className="h-10 w-auto object-contain"
                  />
                </div>
                <div>
                  <span className="block font-display font-bold text-lg">Northstar Crate</span>
                  <span className="block text-[11px] text-[#67b7eb]">
                    Minnesota Treats Monthly
                  </span>
                </div>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Northstar Crate LLC • Eden Prairie, Minnesota. 100% shelf-stable, food-only,
                non-alcoholic Minnesota care packages shipped across the Lower 48.
              </p>
            </div>

            <div className="space-y-2.5">
              <h4 className="font-bold text-white">Explore</h4>
              <ul className="space-y-2 text-xs text-slate-300">
                <li>
                  <a href="#standards" className="hover:text-[#fbb018]">
                    What&apos;s Inside &amp; Standards
                  </a>
                </li>
                <li>
                  <a href="#sample-crates" className="hover:text-[#fbb018]">
                    Sample Crates
                  </a>
                </li>
                <li>
                  <a href="#gift-crate" className="hover:text-[#fbb018]">
                    $79 One-Time Gift Crate
                  </a>
                </li>
                <li>
                  <a href="#pricing" className="hover:text-[#fbb018]">
                    Plans &amp; Pricing
                  </a>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <h4 className="font-bold text-white">Contact &amp; Makers</h4>
              <ul className="space-y-2 text-xs text-slate-300">
                <li>
                  <a
                    href="mailto:hello@northstarcrate.com"
                    className="inline-flex items-center gap-1.5 hover:text-[#fbb018]"
                  >
                    <Mail className="w-3.5 h-3.5 text-[#fbb018]" />
                    hello@northstarcrate.com
                  </a>
                </li>
                <li className="inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#67b7eb]" />
                  Eden Prairie, Minnesota
                </li>
                <li>
                  <a href="/billing" className="hover:text-[#fbb018]">
                    Manage billing
                  </a>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={onOpenVendorModal}
                    className="inline-flex items-center gap-1.5 hover:text-[#fbb018] cursor-pointer"
                  >
                    <Store className="w-3.5 h-3.5 text-[#fbb018]" />
                    Submit a MN Food Brand
                  </button>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <h4 className="font-bold text-white">Shipping &amp; Guarantee</h4>
              <p className="text-xs text-slate-400 leading-relaxed flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-[#fbb018] shrink-0 mt-0.5" />
                <span>
                  Preorders ship February 2027 at the earliest following MN food-handler licensing
                  &amp; commissary setup. Full refund guaranteed if dates slip.
                </span>
              </p>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
            <p>© {new Date().getFullYear()} Northstar Crate LLC. All rights reserved.</p>
            <p>northstarcrate.com • Lower-48 US Shipping Included</p>
          </div>
        </div>
      </footer>
    </>
  );
}
