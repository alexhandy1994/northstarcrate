import { FormEvent, useState } from 'react';
import { CheckCircle2, Mail, Store, X } from 'lucide-react';

interface VendorModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function VendorModal({ isOpen, onClose }: VendorModalProps) {
  const [brandName, setBrandName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [productInfo, setProductInfo] = useState('');
  const [submitted, setSubmitted] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
  };

  const mailtoHref = `mailto:hello@northstarcrate.com?subject=${encodeURIComponent(
    `Minnesota Maker Inquiry — ${brandName}`,
  )}&body=${encodeURIComponent(
    `Brand / Maker Name: ${brandName}\nContact Email: ${contactEmail}\nShelf-Stable Product & Wholesale Details:\n${productInfo}`,
  )}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#051322]/75 backdrop-blur-sm p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="vendor-modal-title"
    >
      <div className="relative w-full max-w-lg rounded-3xl bg-white text-[#081c30] shadow-2xl border border-slate-200 overflow-hidden">
        <div className="bg-[#081c30] text-white px-6 py-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#fbb018]/15 text-[#fbb018] flex items-center justify-center">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#67b7eb]">
                Minnesota Makers
              </p>
              <h3 id="vendor-modal-title" className="font-display text-xl font-bold">
                Partner With Northstar Crate
              </h3>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close vendor modal"
            onClick={() => {
              setSubmitted(false);
              onClose();
            }}
            className="p-2 rounded-full hover:bg-white/10 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!submitted ? (
          <form onSubmit={handleSubmit} className="p-6 sm:p-7 space-y-4">
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              We feature licensed commercial Minnesota food &amp; non-alcoholic beverage makers in
              our rotating monthly assortments and $79 gift crates—including a Maker Story Card
              linking subscribers straight to your site.
            </p>

            <div className="rounded-2xl bg-[#f4f8fc] border border-slate-200/80 p-3.5 text-xs text-slate-600 space-y-1">
              <p className="font-bold text-[#081c30]">What we look for:</p>
              <p>• Minnesota-made &amp; commercially licensed (no cottage-food resale)</p>
              <p>• Shelf-stable (2–12+ months, zero refrigeration) &amp; alcohol-free</p>
              <p>• Compact 1–5 oz formats for monthly crates (or larger for $79 gift crates)</p>
            </div>

            <div>
              <label htmlFor="vendor-brand" className="block text-xs font-semibold mb-1.5">
                Brand &amp; Minnesota City
              </label>
              <input
                id="vendor-brand"
                type="text"
                required
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
                placeholder="e.g., Northwoods Roasting Co. — Duluth, MN"
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm focus:outline-none focus:border-[#3d9be0] focus:ring-2 focus:ring-[#3d9be0]/25"
              />
            </div>

            <div>
              <label htmlFor="vendor-email" className="block text-xs font-semibold mb-1.5">
                Wholesale Contact Email
              </label>
              <input
                id="vendor-email"
                type="email"
                required
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="wholesale@yourbrand.com"
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm focus:outline-none focus:border-[#3d9be0] focus:ring-2 focus:ring-[#3d9be0]/25"
              />
            </div>

            <div>
              <label htmlFor="vendor-info" className="block text-xs font-semibold mb-1.5">
                Product Formats, Packed Weight &amp; Faire/Direct Terms
              </label>
              <textarea
                id="vendor-info"
                rows={3}
                required
                value={productInfo}
                onChange={(e) => setProductInfo(e.target.value)}
                placeholder="Tell us about your shelf-stable SKUs, wholesale pricing, case minimums, and shelf life."
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm focus:outline-none focus:border-[#3d9be0] focus:ring-2 focus:ring-[#3d9be0]/25"
              />
            </div>

            <button
              type="submit"
              className="w-full bg-[#081c30] hover:bg-[#0f2c47] text-white font-bold py-3.5 rounded-full transition-colors cursor-pointer"
            >
              Prepare Maker Introduction
            </button>
          </form>
        ) : (
          <div className="p-7 text-center space-y-5">
            <div className="w-12 h-12 rounded-full bg-[#eaf5fc] text-[#3d9be0] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <div className="space-y-2">
              <h4 className="font-display text-xl font-bold">Thanks for reaching out!</h4>
              <p className="text-xs sm:text-sm text-slate-600">
                Send your wholesale line sheet and sample details directly to our founder team at{' '}
                <strong>hello@northstarcrate.com</strong>.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row justify-center gap-3">
              <a
                href={mailtoHref}
                className="inline-flex items-center justify-center gap-2 bg-[#fbb018] hover:bg-[#fcc245] text-[#081c30] font-bold px-6 py-3 rounded-full"
              >
                <Mail className="w-4 h-4" />
                Email hello@northstarcrate.com
              </a>
              <button
                type="button"
                onClick={() => {
                  setSubmitted(false);
                  onClose();
                }}
                className="text-sm font-semibold text-slate-600 px-4 py-2 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
