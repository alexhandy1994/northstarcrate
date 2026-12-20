import { useEffect, useState } from 'react';
import { PlanId } from './data/northstarData';
import { Navbar } from './components/Navbar';
import { Hero } from './components/Hero';
import { StandardsAndAudience } from './components/StandardsAndAudience';
import { SampleAssortments } from './components/SampleAssortments';
import { GiftCrateShowcase } from './components/GiftCrateShowcase';
import { PricingPlans } from './components/PricingPlans';
import { MakersAndStoryCard } from './components/MakersAndStoryCard';
import { FAQAndFooter } from './components/FAQAndFooter';
import { CheckoutPage } from './components/CheckoutPage';
import { VendorModal } from './components/VendorModal';

type ViewMode = 'home' | 'checkout';

function getInitialView(): ViewMode {
  if (typeof window !== 'undefined' && window.location.hash === '#checkout') {
    return 'checkout';
  }
  return 'home';
}

export function App() {
  const [view, setView] = useState<ViewMode>(getInitialView);
  const [vendorModalOpen, setVendorModalOpen] = useState(false);
  const [selectedPlanId, setSelectedPlanId] = useState<PlanId>('monthly');
  const [selectedAssortment, setSelectedAssortment] = useState<string | null>(null);

  useEffect(() => {
    const syncFromHash = () => {
      setView(window.location.hash === '#checkout' ? 'checkout' : 'home');
    };
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, []);

  const navigateToCheckout = (planId: PlanId, assortment: string | null = selectedAssortment) => {
    setSelectedPlanId(planId);
    if (assortment !== undefined) {
      setSelectedAssortment(assortment);
    }
    setView('checkout');
    window.location.hash = 'checkout';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToHome = () => {
    setView('home');
    if (window.location.hash === '#checkout') {
      window.history.pushState(null, '', window.location.pathname + window.location.search);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (view === 'checkout') {
    return (
      <CheckoutPage
        selectedPlanId={selectedPlanId}
        initialAssortment={selectedAssortment}
        onChangePlan={(id) => setSelectedPlanId(id)}
        onBackToStorefront={navigateToHome}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#081c30]">
      <Navbar
        onGoToCheckout={() => navigateToCheckout('monthly')}
        onOpenVendorModal={() => setVendorModalOpen(true)}
      />

      <main className="flex-1">
        <Hero onSelectPlan={(planId) => navigateToCheckout(planId)} />
        <StandardsAndAudience />
        <SampleAssortments
          onSelectAssortment={(assortmentTitle, recommendedPlan) =>
            navigateToCheckout(recommendedPlan, assortmentTitle)
          }
        />
        <GiftCrateShowcase onSelectPlan={(planId) => navigateToCheckout(planId)} />
        <PricingPlans onSelectPlan={(planId) => navigateToCheckout(planId)} />
        <MakersAndStoryCard onOpenVendorModal={() => setVendorModalOpen(true)} />
      </main>

      <FAQAndFooter
        onGoToCheckout={() => navigateToCheckout('monthly')}
        onOpenVendorModal={() => setVendorModalOpen(true)}
      />

      <VendorModal isOpen={vendorModalOpen} onClose={() => setVendorModalOpen(false)} />
    </div>
  );
}

export default App;
