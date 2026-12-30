import { useState } from 'react';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
  { id: 'transactions', label: 'Transactions', icon: 'receipt_long' },
  { id: 'bank-statement', label: 'Bank Statement', icon: 'account_balance' },
];

export default function Navbar({ activePage, onNavigate, user, onLogout }) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const handleNav = (id) => {
    onNavigate(id);
    setDrawerOpen(false);
  };

  return (
    <>
      {/* Mobile Drawer Backdrop */}
      {drawerOpen && (
        <div
          className="fixed inset-0 bg-light-inverse-surface/50 z-40 lg:hidden"
          onClick={() => setDrawerOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Mobile Navigation Drawer (<lg) */}
      <aside
        aria-label="Mobile Navigation"
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-light-inverse-surface text-light-inverse-on-surface flex flex-col justify-between min-h-screen transform lg:hidden transition-transform duration-surface-enter ease-surface-enter ${
          drawerOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex flex-col gap-gutter-lg p-gutter-md">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => handleNav('dashboard')}
              className="flex items-center gap-gutter-sm text-left"
            >
              <span className="inline-flex items-center justify-center w-9 h-9 rounded bg-light-primary text-light-on-primary">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  account_balance_wallet
                </span>
              </span>
              <div className="flex flex-col">
                <span className="font-headline text-title-md text-light-inverse-on-surface leading-tight">
                  ArthaLedger
                </span>
                <span className="font-label text-label-sm text-light-inverse-primary">
                  Private Ledger
                </span>
              </div>
            </button>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close navigation"
              className="inline-flex items-center justify-center w-8 h-8 rounded text-light-inverse-on-surface hover:bg-light-on-surface/20"
            >
              <span className="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>

          <nav className="flex flex-col gap-gutter-xs">
            {NAV_ITEMS.map((item) => {
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex items-center gap-gutter-sm px-gutter-sm py-gutter-sm rounded font-label text-label-lg transition-colors duration-state-change text-left ${
                    isActive
                      ? 'bg-light-primary text-light-on-primary'
                      : 'text-light-inverse-on-surface hover:bg-light-on-surface/20'
                  }`}
                >
                  <span
                    className={`material-symbols-outlined text-[20px] ${isActive ? 'icon-filled' : ''}`}
                    aria-hidden="true"
                  >
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-gutter-md border-t border-light-outline/40 flex items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm min-w-0">
            <div className="w-8 h-8 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-label text-label-md shrink-0">
              {user?.initials || 'PS'}
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-label text-label-md text-light-inverse-on-surface truncate">
                {user?.name || 'Pavan Shimpi'}
              </span>
              <span className="font-label text-label-sm text-light-inverse-primary">
                {user?.role || 'Administrator'}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            aria-label="Sign out"
            className="inline-flex items-center justify-center w-8 h-8 rounded text-light-inverse-on-surface hover:bg-light-on-surface/20"
          >
            <span className="material-symbols-outlined text-[18px]">logout</span>
          </button>
        </div>
      </aside>

      {/* Signature Espresso Top Masthead */}
      <header className="bg-light-inverse-surface text-light-inverse-on-surface border-b border-light-outline/30 px-gutter-md lg:px-gutter-xl sticky top-0 z-30">
        <div className="max-w-7xl mx-auto h-16 flex items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-md">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded border border-light-outline/50 text-light-inverse-on-surface hover:bg-light-on-surface/20"
            >
              <span className="material-symbols-outlined text-[20px]">menu</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="flex items-center gap-gutter-sm"
            >
              <span className="inline-flex items-center justify-center w-8 h-8 rounded bg-light-primary text-light-on-primary">
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  account_balance_wallet
                </span>
              </span>
              <div className="flex items-baseline gap-gutter-sm">
                <span className="font-headline text-title-md text-light-inverse-on-surface tracking-tight">
                  ArthaLedger
                </span>
                <span className="hidden sm:inline font-label text-label-sm text-light-inverse-primary">
                  Private Ledger
                </span>
              </div>
            </button>
          </div>

          {/* Horizontal Folio Navigation */}
          <nav aria-label="Primary Navigation" className="hidden lg:flex items-center gap-gutter-xs">
            {NAV_ITEMS.map((item) => {
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full font-label text-label-lg transition-colors duration-state-change ${
                    isActive
                      ? 'bg-light-primary text-light-on-primary'
                      : 'text-light-inverse-on-surface hover:bg-light-on-surface/30'
                  }`}
                >
                  <span
                    className={`material-symbols-outlined text-[18px] ${isActive ? 'icon-filled' : ''}`}
                    aria-hidden="true"
                  >
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Signed-in Identity */}
          <div className="flex items-center gap-gutter-sm">
            <div className="hidden sm:flex flex-col text-right">
              <span className="font-label text-label-md text-light-inverse-on-surface leading-tight">
                {user?.name || 'Pavan Shimpi'}
              </span>
              <span className="font-label text-label-sm text-light-inverse-primary leading-tight">
                {user?.role || 'Administrator'}
              </span>
            </div>
            <div className="w-8 h-8 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-label text-label-md shrink-0">
              {user?.initials || 'PS'}
            </div>
            <button
              type="button"
              onClick={onLogout}
              title="Sign out"
              aria-label="Sign out"
              className="hidden lg:inline-flex items-center justify-center w-8 h-8 rounded text-light-inverse-on-surface/80 hover:text-light-inverse-on-surface hover:bg-light-on-surface/20 transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-[18px]">logout</span>
            </button>
          </div>
        </div>
      </header>
    </>
  );
}
