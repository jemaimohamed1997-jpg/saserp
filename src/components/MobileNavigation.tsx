import React, { useState } from 'react';
import { 
  LayoutDashboard, 
  Layers, 
  Users, 
  History, 
  FileSpreadsheet, 
  HardDrive, 
  Cpu, 
  Monitor, 
  Settings as SettingsIcon, 
  LogOut, 
  PlusCircle, 
  MinusCircle, 
  ArrowLeftRight, 
  Save, 
  Menu, 
  X, 
  ChevronRight, 
  ShieldCheck, 
  Droplet,
  Smartphone,
  CheckCircle2,
  Share2
} from 'lucide-react';
import { UserSession, AppSettings } from '../types';
import { Language } from '../lib/i18n';

interface MobileNavigationProps {
  activeTab: string;
  onSelectTab: (tabId: string) => void;
  currentUser: UserSession;
  onLogout: () => void;
  onOpenEntree: () => void;
  onOpenSortie: () => void;
  onOpenTransfert: () => void;
  onOpenSettings: () => void;
  onQuickBackup: () => void;
  settings: AppSettings;
  cuvesCount: number;
  clientsCount: number;
  mouvementsCount: number;
  lang?: Language;
}

export const MobileNavigation: React.FC<MobileNavigationProps> = ({
  activeTab,
  onSelectTab,
  currentUser,
  onLogout,
  onOpenEntree,
  onOpenSortie,
  onOpenTransfert,
  onOpenSettings,
  onQuickBackup,
  settings,
  cuvesCount,
  clientsCount,
  mouvementsCount,
  lang = 'fr'
}) => {
  const isAr = lang === 'ar';
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const handleTabClick = (tabId: string) => {
    onSelectTab(tabId);
    setIsDrawerOpen(false);
  };

  const menuItems = [
    { id: 'dashboard', label: isAr ? 'لوحة المتابعة' : 'Tableau de Bord', icon: LayoutDashboard, badge: undefined },
    { id: 'cuves', label: isAr ? 'الخزانات والصهاريج' : 'Piles & Cuves', icon: Layers, badge: cuvesCount },
    { id: 'clients', label: isAr ? 'الحرفاء والمودعون' : 'Clients & Déposants', icon: Users, badge: clientsCount },
    { id: 'historique', label: isAr ? 'السجل والوصولات' : 'Historique & Bons', icon: History, badge: mouvementsCount },
    { id: 'rapports', label: isAr ? 'التقارير وإكسل' : 'Rapports & Excel', icon: FileSpreadsheet, badge: undefined },
    { id: 'sauvegardes', label: isAr ? 'النسخ الاحتياطي' : 'Sauvegardes & Snapshots', icon: HardDrive, badge: undefined },
  ];

  return (
    <>
      {/* 1. Barre de navigation inférieure fixe pour smartphone (Sticky Bottom Bar) */}
      <nav 
        aria-label="Navigation mobile principale"
        className="fixed bottom-0 left-0 right-0 z-40 bg-[#18132b]/95 backdrop-blur-xl border-t border-violet-300/15 text-violet-200 md:hidden shadow-2xl safe-area-bottom"
      >
        <div className="grid grid-cols-5 h-16 items-center px-1">
          
          {/* Tab: Dashboard */}
          <button
            type="button"
            onClick={() => handleTabClick('dashboard')}
            className={`flex flex-col items-center justify-center h-full w-full py-1 transition cursor-pointer select-none active:scale-95 ${
              activeTab === 'dashboard' 
                ? 'text-violet-200 font-bold' 
                : 'text-violet-300/65 hover:text-white'
            }`}
          >
            <div className={`p-1.5 rounded-xl ${activeTab === 'dashboard' ? 'bg-violet-500/25 border border-violet-400/25' : ''}`}>
              <LayoutDashboard className="w-5 h-5" />
            </div>
            <span className="text-[10px] tracking-tight mt-0.5">{isAr ? 'الرئيسية' : 'Accueil'}</span>
          </button>

          {/* Tab: Cuves */}
          <button
            type="button"
            onClick={() => handleTabClick('cuves')}
            className={`flex flex-col items-center justify-center h-full w-full py-1 transition cursor-pointer select-none active:scale-95 relative ${
              activeTab === 'cuves' 
                ? 'text-violet-200 font-bold' 
                : 'text-violet-300/65 hover:text-white'
            }`}
          >
            <div className={`p-1.5 rounded-xl ${activeTab === 'cuves' ? 'bg-violet-500/25 border border-violet-400/25' : ''}`}>
              <Layers className="w-5 h-5" />
            </div>
            <span className="text-[10px] tracking-tight mt-0.5">{isAr ? 'الخزانات' : 'Cuves'}</span>
            {cuvesCount > 0 && (
              <span className="absolute top-1 right-2 text-[9px] bg-white/[0.12] text-violet-100 rounded-full px-1.5 font-mono tabular-nums border border-violet-300/15">
                {cuvesCount}
              </span>
            )}
          </button>

          {/* Bouton Central Surélevé: Entrée Rapide (Primary Action) */}
          <div className="flex flex-col items-center justify-center -mt-5">
            <button
              type="button"
              onClick={onOpenEntree}
              className="w-13 h-13 rounded-full erp-pill-cta text-white shadow-xl shadow-violet-950/60 flex items-center justify-center border-2 border-[#18132b] active:scale-90 transition cursor-pointer"
              title={isAr ? 'إدخال زيت جديد' : "Nouvelle Entrée d'Huile (Réception)"}
            >
              <PlusCircle className="w-7 h-7" />
            </button>
            <span className="text-[10px] font-extrabold text-violet-200 mt-0.5">{isAr ? 'دخول' : 'Entrée'}</span>
          </div>

          {/* Bouton Sortie Rapide */}
          <button
            type="button"
            onClick={onOpenSortie}
            className="flex flex-col items-center justify-center h-full w-full py-1 text-amber-300 hover:text-amber-200 transition cursor-pointer select-none active:scale-95"
            title={isAr ? 'إخراج / تسليم زيت' : "Nouvelle Sortie d'Huile (Livraison)"}
          >
            <div className="p-1.5 rounded-xl bg-amber-500/15 border border-amber-400/20">
              <MinusCircle className="w-5 h-5 text-amber-300" />
            </div>
            <span className="text-[10px] tracking-tight font-semibold mt-0.5">{isAr ? 'خروج' : 'Sortie'}</span>
          </button>

          {/* Bouton Menu / Plus */}
          <button
            type="button"
            onClick={() => setIsDrawerOpen(true)}
            className={`flex flex-col items-center justify-center h-full w-full py-1 transition cursor-pointer select-none active:scale-95 ${
              isDrawerOpen 
                ? 'text-violet-200 font-bold' 
                : 'text-violet-300/65 hover:text-white'
            }`}
          >
            <div className={`p-1.5 rounded-xl ${isDrawerOpen ? 'bg-violet-500/25 border border-violet-400/25' : ''}`}>
              <Menu className="w-5 h-5" />
            </div>
            <span className="text-[10px] tracking-tight mt-0.5">{isAr ? 'القائمة' : 'Menu'}</span>
          </button>

        </div>
      </nav>

      {/* 2. Tiroir Latéral Plein Écran / Slide-out Mobile Drawer */}
      {isDrawerOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex justify-end">
          
          {/* Backdrop sombre flouté */}
          <div 
            onClick={() => setIsDrawerOpen(false)}
            className="fixed inset-0 bg-black/75 backdrop-blur-sm transition-opacity duration-200" 
          />

          {/* Panneau de contenu latéral */}
          <div className="relative w-4/5 max-w-sm h-full bg-[#151126]/98 backdrop-blur-xl text-violet-50 shadow-2xl flex flex-col z-10 border-l border-violet-300/15 animate-in slide-in-from-right duration-200">
            
            {/* Header du Drawer avec identité et profil */}
            <div className="p-4 border-b border-violet-300/12 bg-[#1c1730]/95">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2.5">
                  <div className="w-9 h-9 rounded-xl bg-violet-500/15 border border-violet-400/25 flex items-center justify-center text-amber-300">
                    <Droplet className="w-5 h-5 fill-amber-300" />
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-white leading-tight">
                      {settings.nomEntreprise}
                    </h3>
                    <p className="text-[11px] font-bold text-amber-300 font-serif" dir="rtl">
                      {settings.sousTitreArabe}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIsDrawerOpen(false)}
                  className="p-1.5 rounded-full text-violet-300 hover:text-white hover:bg-white/[0.08] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Badge Utilisateur connecté */}
              <div className="mt-3 pt-3 border-t border-violet-300/12 flex items-center justify-between">
                <div>
                  <span className="text-[10px] uppercase font-bold text-violet-300/60 block">
                    {isAr ? 'متصل بصفة' : 'Connecté en tant que'}
                  </span>
                  <span className="text-xs font-bold text-white">{currentUser.nomAffiche}</span>
                </div>
                <span className={`text-[10px] uppercase font-mono font-bold px-2.5 py-0.5 rounded-full border ${
                  currentUser.role === 'admin'
                    ? 'bg-violet-500/20 text-violet-200 border-violet-400/30'
                    : 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25'
                }`}>
                  {isAr ? (currentUser.role === 'admin' ? 'مدير' : 'مشغّل') : currentUser.role}
                </span>
              </div>
            </div>

            {/* Actions Rapides en Boutons Touch */}
            <div className="p-3 bg-[#120f1e]/60 border-b border-violet-300/12 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => { onOpenTransfert(); setIsDrawerOpen(false); }}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-full bg-sky-500/15 border border-sky-400/25 text-sky-200 text-xs font-bold active:scale-95 transition cursor-pointer"
              >
                <ArrowLeftRight className="w-4 h-4 text-sky-300" />
                <span>{isAr ? 'تحويل' : 'Transfert'}</span>
              </button>

              <button
                type="button"
                onClick={() => { onQuickBackup(); setIsDrawerOpen(false); }}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-full bg-white/[0.06] border border-violet-300/18 text-violet-100 text-xs font-semibold active:scale-95 transition cursor-pointer"
              >
                <Save className="w-4 h-4 text-violet-300" />
                <span>{isAr ? 'حفظ نسخة' : 'Sauvegarde'}</span>
              </button>
            </div>

            {/* Liste de Navigation */}
            <div className="flex-1 overflow-y-auto py-2 px-3 space-y-1">
              <div className="text-[10px] uppercase font-bold text-violet-300/60 px-3 py-1 tracking-wider">
                {isAr ? 'أقسام إدارة المخزون' : "Modules de l'Huilerie"}
              </div>

              {menuItems.map(item => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleTabClick(item.id)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer active:scale-98 ${
                      isActive 
                        ? 'erp-pill-cta text-white shadow-sm' 
                        : 'text-violet-200/80 hover:bg-white/[0.06] hover:text-white'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-violet-300/70'}`} />
                      <span>{item.label}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      {item.badge !== undefined && (
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono tabular-nums ${
                          isActive ? 'bg-white/20 text-white' : 'bg-white/[0.08] text-violet-200'
                        }`}>
                          {item.badge}
                        </span>
                      )}
                      <ChevronRight className={`w-3.5 h-3.5 text-violet-300/60 ${isAr ? 'rotate-180' : ''}`} />
                    </div>
                  </button>
                );
              })}

              <div className="pt-3 border-t border-violet-300/12 my-2"></div>

              {/* Paramètres de l'huilerie */}
              <button
                type="button"
                onClick={() => { onOpenSettings(); setIsDrawerOpen(false); }}
                className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold text-violet-200/80 hover:bg-white/[0.06] hover:text-white transition cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <SettingsIcon className="w-4 h-4 text-violet-300/70" />
                  <span>{isAr ? 'النسخ الاحتياطي والإعدادات' : 'Paramètres & Tarifs'}</span>
                </div>
                <ChevronRight className={`w-3.5 h-3.5 text-violet-300/60 ${isAr ? 'rotate-180' : ''}`} />
              </button>
            </div>

            {/* Pied du Drawer: Déconnexion */}
            <div className="p-3 border-t border-violet-300/12 bg-[#120f1e]/80">
              <button
                type="button"
                onClick={() => { setIsDrawerOpen(false); onLogout(); }}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-full bg-rose-500/15 border border-rose-400/25 text-rose-200 hover:bg-rose-500/25 text-xs font-bold transition active:scale-95 cursor-pointer"
              >
                <LogOut className="w-4 h-4 text-rose-300" />
                <span>{isAr ? 'تسجيل الخروج' : 'Se déconnecter'}</span>
              </button>
            </div>

          </div>
        </div>
      )}
    </>
  );
};
