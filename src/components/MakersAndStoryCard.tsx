import { useState } from 'react';
import { ExternalLink, MapPin, RefreshCw, Sparkles, Store } from 'lucide-react';
import { MAKER_SPOTLIGHTS } from '../data/northstarData';

interface MakersAndStoryCardProps {
  onOpenVendorModal: () => void;
}

export function MakersAndStoryCard({ onOpenVendorModal }: MakersAndStoryCardProps) {
  const [cardFlipped, setCardFlipped] = useState(false);

  return (
    <section id="makers" className="py-20 bg-white">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-16">
        <div className="grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-5">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#3d9be0]">
              Meet the Makers
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#081c30]">
              Every crate includes a printed Maker Story Card.
            </h2>
            <p className="text-slate-600 leading-relaxed">
              Half the joy of a regional food crate is discovering who roasted the beans, spun
              the honey, or baked the lefse crisps. Every box includes a crisp cardstock guide
              profiling each maker, their Minnesota town, tasting notes, and a direct link so you
              can reorder your favorites.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <button
                type="button"
                onClick={() => setCardFlipped(!cardFlipped)}
                className="inline-flex items-center gap-2 bg-[#081c30] hover:bg-[#0f2c47] text-white font-semibold text-sm px-5 py-3 rounded-full transition-colors cursor-pointer"
              >
                <RefreshCw className="w-4 h-4 text-[#fbb018]" />
                {cardFlipped ? 'Show Front of Story Card' : 'Flip Story Card Preview'}
              </button>

              <button
                type="button"
                onClick={onOpenVendorModal}
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#3d9be0] hover:text-[#081c30] cursor-pointer"
              >
                <Store className="w-4 h-4" />
                Licensed MN maker? Partner with us →
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-[2rem] bg-[#f4f8fc] border border-slate-200/80 p-6 sm:p-8 shadow-sm">
              {!cardFlipped ? (
                <div className="rounded-2xl bg-white border border-slate-200/80 p-6 sm:p-7 space-y-5 shadow-md">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                    <div className="flex items-center gap-3">
                      <img
                        src="/images/logo.png"
                        alt="Northstar Crate"
                        className="h-10 w-10 object-contain"
                      />
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#3d9be0]">
                          Sample Maker Story Card
                        </p>
                        <h3 className="font-display text-lg font-bold text-[#081c30]">
                          Inside Your February Assortment
                        </h3>
                      </div>
                    </div>
                    <span className="rounded-full bg-[#fef6e2] px-2.5 py-1 text-xs font-bold text-[#e09600]">
                      Front
                    </span>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-display font-bold text-base text-[#081c30]">
                        Sted Chocolate — Fergus Falls, MN
                      </span>
                      <span className="text-[11px] bg-[#081c30] text-[#fbb018] px-2.5 py-0.5 rounded-full font-semibold">
                        Craft Chocolate
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      “Handmade in western Minnesota lake country, our 2 oz Caramel Crack and
                      Almond Maple Brittle bars pair rich dark chocolate with crisp toffee crunch
                      built to travel cleanly during winter months.”
                    </p>
                    <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                      <span>Pairs well with: Fresh-roasted MN dark roast</span>
                      <span className="inline-flex items-center gap-1 font-semibold text-[#3d9be0]">
                        stedfoods.com <ExternalLink className="w-3 h-3" />
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl bg-[#081c30] text-white border border-white/10 p-6 sm:p-7 space-y-5 shadow-md">
                  <div className="flex items-center justify-between border-b border-white/10 pb-4">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#67b7eb]">
                        Maker Directory &amp; Tasting Notes
                      </p>
                      <h3 className="font-display text-lg font-bold">
                        4–5 Makers Profiled Each Month
                      </h3>
                    </div>
                    <span className="rounded-full bg-[#fbb018] px-2.5 py-1 text-xs font-bold text-[#081c30]">
                      Back
                    </span>
                  </div>

                  <ul className="space-y-3 text-xs sm:text-sm">
                    <li className="flex justify-between gap-3 border-b border-white/10 pb-2">
                      <div>
                        <strong className="block text-white">Duluth Candy Co.</strong>
                        <span className="text-slate-300">Duluth Mix Caramel &amp; Cheddar</span>
                      </div>
                      <span className="text-[#fbb018] shrink-0">Duluth, MN</span>
                    </li>
                    <li className="flex justify-between gap-3 border-b border-white/10 pb-2">
                      <div>
                        <strong className="block text-white">SOUL GRAIN</strong>
                        <span className="text-slate-300">Small-Batch Mini Granola</span>
                      </div>
                      <span className="text-[#fbb018] shrink-0">Saint Paul, MN</span>
                    </li>
                    <li className="flex justify-between gap-3 border-b border-white/10 pb-2">
                      <div>
                        <strong className="block text-white">Lillie&apos;s Lollipops</strong>
                        <span className="text-slate-300">Raw MN Honey Lollipops</span>
                      </div>
                      <span className="text-[#fbb018] shrink-0">Audubon, MN</span>
                    </li>
                    <li className="flex justify-between gap-3">
                      <div>
                        <strong className="block text-white">Tiger Trail Lefse Chip Co.</strong>
                        <span className="text-slate-300">Crisp Shelf-Stable Lefse Chips</span>
                      </div>
                      <span className="text-[#fbb018] shrink-0">Northern MN</span>
                    </li>
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>

        <div>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.2em] text-[#3d9be0] mb-1">
                <Sparkles className="w-3.5 h-3.5" />
                Example Minnesota Makers &amp; Treats
              </span>
              <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#081c30]">
                Crafted across the North Star State
              </h3>
            </div>
            <p className="text-xs text-slate-500 max-w-sm">
              Rotating monthly assortments feature licensed commercial MN brands—so each month
              brings fresh flavors from different towns.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {MAKER_SPOTLIGHTS.map((maker) => (
              <div
                key={maker.name}
                className="rounded-3xl bg-[#f8fbfd] border border-slate-200/80 p-5 flex flex-col justify-between hover:border-[#67b7eb] hover:shadow-md transition-all"
              >
                <div className="space-y-2.5">
                  <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-[#3d9be0]">
                    {maker.category}
                  </span>
                  <h4 className="font-display text-lg font-bold text-[#081c30]">{maker.name}</h4>
                  <p className="inline-flex items-center gap-1 text-xs font-semibold text-[#e09600]">
                    <MapPin className="w-3.5 h-3.5" />
                    {maker.town}
                  </p>
                  <p className="text-xs font-semibold text-[#081c30]/90">{maker.specialty}</p>
                  <p className="text-xs text-slate-600 leading-relaxed">{maker.storySnippet}</p>
                </div>
                <p className="mt-4 pt-3 border-t border-slate-200/70 text-[11px] text-slate-500 font-medium">
                  {maker.shelfLife}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
