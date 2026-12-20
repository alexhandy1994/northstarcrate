import { useState } from 'react';
import { Menu, X, ArrowUpRight, Sparkles } from 'lucide-react';

interface NavbarProps {
  onGoToCheckout: () => void;
  onOpenVendorModal: () => void;
}

export function Navbar({ onGoToCheckout, onOpenVendorModal }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { label: "What's Inside", href: '#standards' },
    { label: 'Sample Crates', href: '#sample-crates' },
    { label: 'Gift Crate', href: '#gift-crate' },
    { label: 'Pricing', href: '#pricing' },
    { label: 'Makers', href: '#makers' },
    { label: 'FAQ', href: '#faq' },
  ];

  return (
    <header className="sticky top-0 z-40">
      {/* Launch Banner */}
      <div className="bg-[#081c30] text-white px-4 py-2 text-center text-xs sm:text-sm">
        <p className="max-w-6xl mx-auto flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#fbb018]">
            <Sparkles className="w-3.5 h-3.5" />
            Feb 2027 Preorders Open
          </span>
          <span className="text-slate-300">
            First crates ship February 2027 (not Christmas 2026) • Lower-48 shipping included •
            Full refund guarantee
          </span>
        </p>
      </div>

      {/* Crisp Glass Navbar */}
      <nav className="bg-white/90 backdrop-blur-xl border-b border-slate-200/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-20 flex items-center justify-between gap-4">
          <a href="#" className="flex items-center gap-3 shrink-0 group">
            <img
              src="/images/logo.png"
              alt="Northstar Crate"
              className="h-14 w-auto object-contain transition-transform duration-200 group-hover:scale-[1.03]"
            />
            <div className="hidden sm:block leading-tight">
              <span className="block font-display font-extrabold text-lg tracking-tight text-[#081c30]">
                Northstar Crate
              </span>
              <span className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#3d9be0]">
                Minnesota Treats Monthly
              </span>
            </div>
          </a>

          {/* Desktop Navigation Pills */}
          <div className="hidden lg:flex items-center gap-1 bg-slate-100/80 p-1 rounded-full border border-slate-200/60">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="px-3.5 py-1.5 rounded-full text-sm font-medium text-[#081c30]/80 hover:text-[#081c30] hover:bg-white transition-all"
              >
                {link.label}
              </a>
            ))}
          </div>

          {/* Right CTAs */}
          <div className="hidden md:flex items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenVendorModal}
              className="text-xs font-semibold text-[#081c30]/75 hover:text-[#081c30] px-3.5 py-2 rounded-full hover:bg-slate-100 transition-colors cursor-pointer"
            >
              For MN Makers
            </button>
            <button
              type="button"
              onClick={onGoToCheckout}
              className="inline-flex items-center gap-1.5 bg-[#081c30] hover:bg-[#0f2c47] text-white font-semibold text-sm px-5 py-2.5 rounded-full shadow-sm transition-all hover:-translate-y-0.5 cursor-pointer"
            >
              Preorder Crate
              <ArrowUpRight className="w-4 h-4 text-[#fbb018]" />
            </button>
          </div>

          <button
            type="button"
            aria-label="Toggle navigation menu"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="lg:hidden p-2 rounded-xl text-[#081c30] hover:bg-slate-100 cursor-pointer"
          >
            {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="block px-3 py-2.5 rounded-xl text-sm font-semibold text-[#081c30] hover:bg-slate-50"
              >
                {link.label}
              </a>
            ))}
            <div className="pt-3 border-t border-slate-100 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onGoToCheckout();
                }}
                className="w-full inline-flex items-center justify-center gap-2 bg-[#081c30] text-white font-semibold text-sm px-5 py-3 rounded-full cursor-pointer"
              >
                Preorder Feb 2027 Crate
                <ArrowUpRight className="w-4 h-4 text-[#fbb018]" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenVendorModal();
                }}
                className="w-full text-center text-sm font-semibold text-[#081c30]/75 py-2 cursor-pointer"
              >
                Partner as a Minnesota Maker
              </button>
            </div>
          </div>
        )}
      </nav>
    </header>
  );
}
