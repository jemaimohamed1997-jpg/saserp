import React from 'react';
import { 
  Database, 
  TrendingUp, 
  TrendingDown, 
  AlertTriangle, 
  CheckCircle2, 
  Droplet, 
  Users, 
  ArrowUpRight, 
  ArrowDownLeft, 
  Plus, 
  Layers,
  ShieldCheck,
  PlusCircle,
  MinusCircle,
  ArrowLeftRight,
  Share2,
  Smartphone
} from 'lucide-react';
import { CuveDetails, Movement, Client, ClientBalance, AppSettings } from '../types';
import { Language, formatMovementTypeLabel } from '../lib/i18n';
import { getLocalTodayIsoDate } from '../lib/dateUtils';

interface DashboardProps {
  cuvesDetails: CuveDetails[];
  mouvements: Movement[];
  clients: Client[];
  clientBalances: ClientBalance[];
  onOpenEntreeForCuve: (cuveId: string) => void;
  onOpenSortieForClient: (clientId: string) => void;
  onOpenEntree?: () => void;
  onOpenSortie?: () => void;
  onOpenTransfert?: () => void;
  onPrintBon?: (movement: Movement) => void;
  onSelectTab: (tabKey: string) => void;
  settings: AppSettings;
  lang?: Language;
}

export const Dashboard: React.FC<DashboardProps> = ({
  cuvesDetails,
  mouvements,
  clients,
  clientBalances,
  onOpenEntreeForCuve,
  onOpenSortieForClient,
  onOpenEntree,
  onOpenSortie,
  onOpenTransfert,
  onPrintBon,
  onSelectTab,
  settings,
  lang = 'fr'
}) => {
  const isAr = lang === 'ar';
  const unitLabel = isAr ? 'ل' : settings.unite;
  // Calculs globaux
  const activeCuves = cuvesDetails.filter(c => c.active);
  const totalCapacite = activeCuves.reduce((acc, c) => acc + c.capaciteMax, 0);
  const totalStock = activeCuves.reduce((acc, c) => acc + c.stockActuel, 0);
  const totalRestant = Math.max(0, totalCapacite - totalStock);
  const tauxGlobal = totalCapacite > 0 ? Math.round((totalStock / totalCapacite) * 1000) / 10 : 0;

  // Mouvements du jour
  const todayStr = getLocalTodayIsoDate();
  const mouvementsJour = mouvements.filter(m => m.dateMouvement.slice(0, 10) === todayStr && !m.estAnnule);
  
  const entreesJour = mouvementsJour
    .filter(m => m.typeMouvement === 'ENTREE' || m.typeMouvement === 'TRANSFERT_ENTREE')
    .reduce((acc, m) => acc + m.quantite, 0);

  const sortiesJour = mouvementsJour
    .filter(m => m.typeMouvement === 'SORTIE' || m.typeMouvement === 'TRANSFERT_SORTIE')
    .reduce((acc, m) => acc + m.quantite, 0);

  // Alertes de cuves presque pleines
  const alertesCuves = activeCuves.filter(c => c.tauxRemplissage >= settings.alertSeuilRemplissage);

  return (
    <div className="space-y-4 sm:space-y-6">
      
      {/* SECTION SPÉCIALE SMARTPHONE : Actions Rapides & Synthèse Tactile */}
      <div className="md:hidden space-y-3">
        
        {/* Barre de 3 Grands Boutons Tactiles (Touch targets >= 48px) */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => onOpenEntree ? onOpenEntree() : onOpenEntreeForCuve(activeCuves[0]?.id || '')}
            className="flex items-center justify-center gap-2 py-3 px-3.5 bg-emerald-600/90 hover:bg-emerald-500 border border-emerald-400/25 active:scale-95 text-white font-extrabold text-sm rounded-full shadow-sm transition cursor-pointer"
          >
            <PlusCircle className="w-5 h-5 text-emerald-100" />
            <span>{isAr ? '+ دخول زيت' : "+ Entrée d'Huile"}</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenSortie ? onOpenSortie() : onOpenSortieForClient('')}
            className="flex items-center justify-center gap-2 py-3 px-3.5 bg-amber-500/90 hover:bg-amber-400 border border-amber-300/30 active:scale-95 text-slate-950 font-extrabold text-sm rounded-full shadow-sm transition cursor-pointer"
          >
            <MinusCircle className="w-5 h-5 text-slate-950" />
            <span>{isAr ? '- خروج زيت' : "- Sortie d'Huile"}</span>
          </button>
        </div>

        {/* Transfert inter-cuve tactile */}
        {onOpenTransfert && (
          <button
            type="button"
            onClick={onOpenTransfert}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-3 bg-sky-500/20 hover:bg-sky-500/30 text-sky-200 border border-sky-400/25 active:scale-98 font-bold text-xs rounded-full transition cursor-pointer"
          >
            <ArrowLeftRight className="w-4 h-4 text-sky-300" />
            <span>{isAr ? 'تحويل الزيت بين خزانين' : "Transférer de l'huile entre 2 cuves"}</span>
          </button>
        )}

        {/* Mini Carte Synthèse Mobile */}
        <div className="erp-glass-card rounded-2xl p-3.5">
          <div className="flex items-center justify-between text-xs pb-2 border-b border-violet-300/12">
            <span className="font-bold text-white flex items-center gap-1.5">
              <Droplet className="w-4 h-4 text-emerald-400 fill-emerald-400/30" />
              {isAr ? 'الوضع العام للخزانات' : 'État Général de la Cuverie'}
            </span>
            <span className="text-[11px] font-mono font-bold text-emerald-300 bg-emerald-500/15 px-2.5 py-0.5 rounded-full border border-emerald-400/25">
              {activeCuves.length} {isAr ? 'خزانات نشطة' : 'cuves actives'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2.5">
            <div>
              <span className="text-[10px] uppercase font-bold text-violet-300/65 block">
                {isAr ? 'إجمالي المخزون' : 'Stock Total Stocké'}
              </span>
              <span className="font-mono tabular-nums font-extrabold text-base text-white">
                {totalStock.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} {unitLabel}
              </span>
              <div className="text-[10px] text-emerald-300 font-semibold mt-0.5">
                {tauxGlobal}% {isAr ? 'من السعة' : 'de la capacité'}
              </div>
            </div>

            <div>
              <span className="text-[10px] uppercase font-bold text-violet-300/65 block">
                {isAr ? 'السعة الشاغرة' : 'Capacité Libre'}
              </span>
              <span className="font-mono tabular-nums font-extrabold text-base text-amber-300">
                {totalRestant.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} {unitLabel}
              </span>
              <div className="text-[10px] text-violet-300/65 font-semibold mt-0.5 font-mono tabular-nums">
                {isAr ? 'الإجمالي:' : 'Total :'} {totalCapacite.toLocaleString('fr-FR')} {isAr ? 'ل' : 'L'}
              </div>
            </div>
          </div>

          {/* Statistiques Journalières Mobile */}
          <div className="mt-3 pt-2.5 border-t border-violet-300/12 grid grid-cols-2 gap-2 text-xs">
            <div className="bg-emerald-500/[0.08] p-2.5 rounded-xl border border-emerald-400/20">
              <span className="text-[10px] font-bold text-emerald-300/90 block">
                {isAr ? 'دخول اليوم' : 'Entrées du jour'}
              </span>
              <span className="font-mono tabular-nums font-extrabold text-sm text-emerald-300">
                +{entreesJour.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} {isAr ? 'ل' : 'L'}
              </span>
            </div>
            <div className="bg-amber-500/[0.08] p-2.5 rounded-xl border border-amber-400/20">
              <span className="text-[10px] font-bold text-amber-300/90 block">
                {isAr ? 'خروج اليوم' : 'Sorties du jour'}
              </span>
              <span className="font-mono tabular-nums font-extrabold text-sm text-amber-300">
                -{sortiesJour.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} {isAr ? 'ل' : 'L'}
              </span>
            </div>
          </div>
        </div>

      </div>
      
      {/* Alertes d'encombrement / Cuves presque pleines */}
      {alertesCuves.length > 0 && (
        <div className={`erp-glass-card bg-amber-500/[0.09] border border-amber-400/25 ${isAr ? 'border-r-4 rounded-l-2xl' : 'border-l-4 rounded-r-2xl'} border-l-amber-400 p-4 flex items-start gap-3`}>
          <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
          <div className="flex-1">
            <h4 className="text-sm font-bold text-amber-200">
              {isAr
                ? `تنبيه امتلاء الخزانات (${alertesCuves.length} خزان قيد المراقبة)`
                : `Alerte Capacité Cuverie (${alertesCuves.length} ${alertesCuves.length > 1 ? 'cuves en vigilance' : 'cuve en vigilance'})`}
            </h4>
            <div className="mt-1.5 flex flex-wrap gap-2 text-xs text-amber-200/90">
              {alertesCuves.map(c => (
                <span key={c.id} className="inline-flex items-center gap-1 bg-amber-500/15 font-medium px-2.5 py-1 rounded-full border border-amber-400/25 font-mono tabular-nums">
                  <strong>{c.numero} - {c.nom}</strong> : {c.stockActuel.toLocaleString('fr-FR')} {isAr ? 'ل' : 'L'} / {c.capaciteMax.toLocaleString('fr-FR')} {isAr ? 'ل' : 'L'} ({c.tauxRemplissage}% {isAr ? 'ممتلئ' : 'plein'})
                  &bull; {isAr ? 'المتبقي :' : 'Reste :'} {c.capaciteRestante.toLocaleString('fr-FR')} {isAr ? 'ل' : 'L'}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Cartes KPI Principales */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* Total Stocké */}
        <div className="erp-glass-card rounded-2xl p-5 relative overflow-hidden">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-violet-300/70">
                {isAr ? 'الرصيد الجملي بالخزانات' : 'Stock Total en Cuves'}
              </p>
              <h3 className="text-2xl font-extrabold font-mono tabular-nums text-white mt-1">
                {totalStock.toLocaleString('fr-FR', { minimumFractionDigits: settings.precisionDecimales, maximumFractionDigits: settings.precisionDecimales })}
                <span className="text-sm font-semibold text-emerald-300 ms-1.5">{unitLabel}</span>
              </h3>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-400/25 text-emerald-300 flex items-center justify-center">
              <Droplet className="w-5 h-5 fill-emerald-400/20" />
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between text-xs text-violet-300/70 pt-3 border-t border-violet-300/12">
            <span>{isAr ? 'نسبة الامتلاء:' : 'Taux de remplissage :'}</span>
            <span className="font-bold font-mono tabular-nums text-emerald-300">{tauxGlobal}%</span>
          </div>
          {/* Progress bar */}
          <div className="w-full bg-white/[0.06] rounded-full h-1.5 mt-2 overflow-hidden">
            <div 
              className="bg-gradient-to-r from-emerald-500 to-teal-400 h-1.5 rounded-full transition-all duration-500" 
              style={{ width: `${Math.min(100, tauxGlobal)}%` }}
            />
          </div>
        </div>

        {/* Capacité Restante Libre */}
        <div className="erp-glass-card rounded-2xl p-5 relative overflow-hidden">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-violet-300/70">
                {isAr ? 'السعة الشاغرة المتاحة' : 'Capacité Restante Libre'}
              </p>
              <h3 className="text-2xl font-extrabold font-mono tabular-nums text-white mt-1">
                {totalRestant.toLocaleString('fr-FR', { minimumFractionDigits: settings.precisionDecimales, maximumFractionDigits: settings.precisionDecimales })}
                <span className="text-sm font-semibold text-amber-300 ms-1.5">{unitLabel}</span>
              </h3>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/25 text-amber-300 flex items-center justify-center">
              <Database className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between text-xs text-violet-300/70 pt-3 border-t border-violet-300/12">
            <span>{isAr ? 'طاقة الاستيعاب القصوى:' : 'Capacité totale installation :'}</span>
            <span className="font-bold font-mono tabular-nums text-white">{totalCapacite.toLocaleString('fr-FR')} {isAr ? 'ل' : 'L'}</span>
          </div>
          <div className="w-full bg-white/[0.06] rounded-full h-1.5 mt-2 overflow-hidden">
            <div 
              className="bg-gradient-to-r from-amber-500 to-yellow-400 h-1.5 rounded-full transition-all duration-500" 
              style={{ width: `${Math.max(0, 100 - tauxGlobal)}%` }}
            />
          </div>
        </div>

        {/* Entrées du jour */}
        <div className="erp-glass-card rounded-2xl p-5 border-emerald-400/20 bg-emerald-500/[0.06]">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-300/80">
                {isAr ? 'الكميات الداخلة اليوم' : "Entrées du Jour (Aujourd'hui)"}
              </p>
              <h3 className="text-2xl font-extrabold font-mono tabular-nums text-emerald-300 mt-1">
                +{entreesJour.toLocaleString('fr-FR', { minimumFractionDigits: 1 })}
                <span className="text-sm font-semibold text-emerald-200/70 ms-1.5">{isAr ? 'ل' : 'L'}</span>
              </h3>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-400/25 text-emerald-300 flex items-center justify-center">
              <ArrowDownLeft className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between text-xs text-violet-300/70 pt-3 border-t border-violet-300/12">
            <span>{isAr ? 'وصولات الاستلام اليوم:' : "Bons de réception aujourd'hui :"}</span>
            <span className="font-bold font-mono tabular-nums text-white">
              {mouvementsJour.filter(m => m.typeMouvement === 'ENTREE').length} {isAr ? 'وصل' : 'bons'}
            </span>
          </div>
        </div>

        {/* Sorties du jour */}
        <div className="erp-glass-card rounded-2xl p-5 border-amber-400/20 bg-amber-500/[0.06]">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-amber-300/80">
                {isAr ? 'الكميات الخارجة اليوم' : 'Sorties / Retraits du Jour'}
              </p>
              <h3 className="text-2xl font-extrabold font-mono tabular-nums text-amber-300 mt-1">
                -{sortiesJour.toLocaleString('fr-FR', { minimumFractionDigits: 1 })}
                <span className="text-sm font-semibold text-amber-200/70 ms-1.5">{isAr ? 'ل' : 'L'}</span>
              </h3>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/25 text-amber-300 flex items-center justify-center">
              <ArrowUpRight className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between text-xs text-violet-300/70 pt-3 border-t border-violet-300/12">
            <span>{isAr ? 'وصولات الخروج اليوم:' : "Bons de sortie aujourd'hui :"}</span>
            <span className="font-bold font-mono tabular-nums text-white">
              {mouvementsJour.filter(m => m.typeMouvement === 'SORTIE').length} {isAr ? 'وصل' : 'bons'}
            </span>
          </div>
        </div>

      </div>

      {/* État Graphique en Temps Réel des Piles / Cuves */}
      <div className="erp-glass-surface rounded-2xl p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Layers className="w-5 h-5 text-violet-300" />
              {isAr ? 'متابعة الخزانات وصهاريج زيت الزيتون' : "Surveillance des Piles & Cuves d'Huile d'Olive"}
            </h2>
            <p className="text-xs text-violet-300/65">
              {isAr ? 'مراقبة الحجم وتوزيع المخزون حسب الحرفاء لحظياً' : 'Contrôle volumétrique et répartition par client en temps réel'}
            </p>
          </div>
          <button
            onClick={() => onSelectTab('cuves')}
            className="text-xs font-bold text-violet-300 hover:text-white flex items-center gap-1 cursor-pointer transition"
          >
            {isAr ? 'إدارة الخزانات ←' : 'Gérer les cuves →'}
          </button>
        </div>

        {activeCuves.length === 0 ? (
          <div className="bg-[#151126]/80 border border-dashed border-violet-300/20 rounded-2xl p-8 text-center">
            <Layers className="w-8 h-8 text-violet-300/50 mx-auto mb-2" />
            <h4 className="font-bold text-sm text-white">
              {isAr ? 'لا توجد خزانات مسجلة بعد' : 'Aucune pile inox configurée'}
            </h4>
            <p className="text-xs text-violet-300/65 mt-1 mb-4">
              {isAr ? 'قم بإضافة خزانات التخزين للبدء في متابعة المخزون.' : 'Votre cuverie est propre et prête. Configurez vos piles de stockage pour commencer.'}
            </p>
            <button
              type="button"
              onClick={() => onSelectTab('cuves')}
              className="inline-flex items-center gap-1.5 px-4 py-2 erp-pill-cta text-white rounded-full text-xs font-bold transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{isAr ? 'إعداد الخزانات الأولى' : 'Configurer vos premières piles'}</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {activeCuves.map(cuve => {
            const isNearFull = cuve.tauxRemplissage >= settings.alertSeuilRemplissage;
            const isFull = cuve.capaciteRestante <= 0.001;

            return (
              <div 
                key={cuve.id} 
                className={`rounded-2xl border p-4.5 transition-all flex flex-col justify-between bg-[#151126]/80 ${
                  isFull 
                    ? 'border-rose-400/35 bg-rose-500/[0.08]' 
                    : isNearFull 
                    ? 'border-amber-400/35 bg-amber-500/[0.08]' 
                    : 'border-violet-300/12 hover:border-violet-300/25'
                }`}
              >
                <div>
                  <div className="flex justify-between items-start">
                    <span className="font-mono text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-violet-500/20 border border-violet-400/25 text-violet-200">
                      {cuve.numero}
                    </span>
                    <span className={`text-xs font-bold font-mono tabular-nums px-2.5 py-0.5 rounded-full border ${
                      isFull 
                        ? 'bg-rose-500/15 text-rose-300 border-rose-400/25' 
                        : isNearFull 
                        ? 'bg-amber-500/15 text-amber-300 border-amber-400/25' 
                        : 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25'
                    }`}>
                      {cuve.tauxRemplissage}%
                    </span>
                  </div>

                  <h4 className="text-sm font-bold text-white mt-2 truncate" title={cuve.nom}>
                    {cuve.nom}
                  </h4>

                  {/* Cuve Graphic Container */}
                  <div className="my-3.5 relative bg-[#120f1e]/95 rounded-xl h-20 overflow-hidden border border-violet-300/15 flex items-end">
                    {/* Liquid fill */}
                    <div 
                      className={`w-full transition-all duration-700 flex items-center justify-center text-[11px] font-mono font-bold text-white shadow-inner ${
                        isFull 
                          ? 'bg-gradient-to-t from-rose-600 to-amber-500' 
                          : isNearFull 
                          ? 'bg-gradient-to-t from-amber-600 to-lime-500' 
                          : 'bg-gradient-to-t from-emerald-600 to-teal-400'
                      }`}
                      style={{ height: `${Math.max(8, Math.min(100, cuve.tauxRemplissage))}%` }}
                    >
                      {cuve.stockActuel > 0 && (
                        <span className="drop-shadow-sm px-1 truncate tabular-nums">
                          {cuve.stockActuel.toLocaleString('fr-FR')} L
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1 text-xs text-violet-200/75">
                    <div className="flex justify-between">
                      <span>{isAr ? 'السعة القصوى:' : 'Capacité maximale :'}</span>
                      <span className="font-semibold font-mono tabular-nums text-white">{cuve.capaciteMax.toLocaleString('fr-FR')} {isAr ? 'ل' : 'L'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>{isAr ? 'السعة الشاغرة:' : 'Disponible / Libre :'}</span>
                      <span className={`font-semibold font-mono tabular-nums ${isFull ? 'text-rose-300 font-bold' : 'text-white'}`}>
                        {cuve.capaciteRestante.toLocaleString('fr-FR')} {isAr ? 'ل' : 'L'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>{isAr ? 'المودعون:' : 'Déposants actifs :'}</span>
                      <span className="font-semibold font-mono tabular-nums text-white">{cuve.clients.length} {isAr ? 'حرفاء' : 'clients'}</span>
                    </div>
                  </div>

                  {/* Client Breakdown Pills */}
                  {cuve.clients.length > 0 && (
                    <div className="mt-3 pt-2 border-t border-violet-300/12 space-y-1">
                      <div className="text-[10px] font-bold text-violet-300/65 uppercase tracking-wider">
                        {isAr ? 'توزيع الحرفاء:' : 'Répartition :'}
                      </div>
                      <div className="space-y-1 max-h-20 overflow-y-auto pe-1">
                        {cuve.clients.map((item, idx) => (
                          <div key={idx} className="flex justify-between text-[11px] text-violet-100/85">
                            <span className="truncate max-w-[130px] font-medium" title={item.client.nomComplet}>
                              {item.client.nomComplet}
                            </span>
                            <span className="font-mono tabular-nums font-bold text-emerald-300">
                              {item.quantite.toLocaleString('fr-FR')} {isAr ? 'ل' : 'L'}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-violet-300/12">
                  <button
                    disabled={isFull}
                    onClick={() => onOpenEntreeForCuve(cuve.id)}
                    className={`w-full py-1.5 px-3 rounded-full text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                      isFull 
                        ? 'bg-white/[0.05] text-violet-300/40 border border-violet-300/10 cursor-not-allowed' 
                        : 'bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25 active:scale-95 cursor-pointer border border-emerald-400/25'
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {isFull ? (isAr ? 'الخزان ممتلئ' : 'Cuve Pleine') : (isAr ? 'دخول زيت جديد' : 'Nouvelle Entrée')}
                  </button>
                </div>
              </div>
            );
          })}
          </div>
        )}
      </div>

      {/* Section Deux Colonnes : Soldes par Client & Derniers Mouvements */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Soldes par Client */}
        <div className="erp-glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                <Users className="w-4 h-4 text-violet-300" />
                {isAr ? 'أرصدة الزيت حسب الحريف / الفلاح' : "Soldes d'Huile par Client / Déposant"}
              </h3>
              <p className="text-xs text-violet-300/65">
                {isAr ? 'مجموع الزيت المودع باسم كل فلاح' : 'Stock total confié par chaque producteur'}
              </p>
            </div>
            <button
              onClick={() => onSelectTab('clients')}
              className="text-xs font-semibold text-violet-300 hover:text-white cursor-pointer transition"
            >
              {isAr ? 'كل الحرفاء ←' : 'Tous les clients →'}
            </button>
          </div>

          <div className="divide-y divide-violet-300/10 max-h-80 overflow-y-auto">
            {clientBalances.length === 0 ? (
              <div className="py-8 text-center text-xs text-violet-300/50 italic">
                {isAr ? 'لا يوجد أي حساب حريف مسجل حالياً.' : 'Aucun compte client enregistré pour le moment.'}
              </div>
            ) : (
              clientBalances.map(cb => (
                <div key={cb.client.id} className="py-2.5 flex items-center justify-between text-xs hover:bg-violet-400/[0.06] px-2 rounded-xl transition">
                  <div>
                    <div className="font-bold text-white">{cb.client.nomComplet}</div>
                    <div className="text-[11px] text-violet-300/65 font-mono flex items-center gap-2">
                      <span>{cb.client.codeClient}</span>
                      {cb.client.telephone && <span>&bull; {cb.client.telephone}</span>}
                    </div>
                  </div>
                  <div className={isAr ? 'text-left' : 'text-right'}>
                    <div className="font-mono tabular-nums font-extrabold text-sm text-emerald-300">
                      {cb.totalStock.toLocaleString('fr-FR', { minimumFractionDigits: 1 })} {isAr ? 'ل' : 'L'}
                    </div>
                    <button
                      onClick={() => onOpenSortieForClient(cb.client.id)}
                      disabled={cb.totalStock <= 0}
                      className="text-[11px] font-bold text-amber-300 hover:text-amber-200 disabled:text-violet-300/30 disabled:cursor-not-allowed cursor-pointer"
                    >
                      {isAr ? 'سحب زيت ←' : 'Retirer →'}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Dernières Opérations Enregistrées */}
        <div className="erp-glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-violet-300" />
                {isAr ? 'سجل آخر العمليات' : 'Journal des Dernières Opérations'}
              </h3>
              <p className="text-xs text-violet-300/65">
                {isAr ? 'متابعة فورية بأرقام الوصولات الرسمية' : 'Traçabilité immédiate avec numéros de bons'}
              </p>
            </div>
            <button
              onClick={() => onSelectTab('historique')}
              className="text-xs font-semibold text-violet-300 hover:text-white cursor-pointer transition"
            >
              {isAr ? 'السجل الكامل ←' : 'Journal complet →'}
            </button>
          </div>

          <div className="divide-y divide-violet-300/10 max-h-80 overflow-y-auto">
            {mouvements.length === 0 ? (
              <div className="py-8 text-center text-xs text-violet-300/50 italic">
                {isAr ? 'لم يتم تسجيل أي حركة زيت بعد.' : "Aucun mouvement d'huile enregistré pour le moment."}
              </div>
            ) : (
              mouvements.slice(0, 7).map(m => {
              const isEntree = m.typeMouvement === 'ENTREE' || m.typeMouvement === 'TRANSFERT_ENTREE';
              const isTransfert = m.typeMouvement.startsWith('TRANSFERT');
              const cl = clients.find(c => c.id === m.clientId);

              return (
                <div key={m.id} className="py-2.5 flex items-center justify-between text-xs hover:bg-violet-400/[0.06] px-2 rounded-xl transition">
                  <div className="flex items-start gap-2.5">
                    <span className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                      m.estAnnule 
                        ? 'bg-rose-400' 
                        : isEntree 
                        ? 'bg-emerald-400' 
                        : isTransfert 
                        ? 'bg-sky-400' 
                        : 'bg-amber-400'
                    }`} />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-white">{m.numeroBon}</span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border uppercase ${
                          m.estAnnule
                            ? 'bg-rose-500/15 text-rose-300 border-rose-400/25 line-through'
                            : isEntree
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25'
                            : isTransfert
                            ? 'bg-sky-500/15 text-sky-300 border-sky-400/25'
                            : 'bg-amber-500/15 text-amber-300 border-amber-400/25'
                        }`}>
                          {formatMovementTypeLabel(m.typeMouvement, lang)}
                        </span>
                      </div>
                      <div className="text-[11px] text-violet-300/65 mt-0.5">
                        {cl?.nomComplet || (isAr ? 'حريف' : 'Client')} &bull; {new Date(m.dateMouvement).toLocaleDateString('fr-FR')} {new Date(m.dateMouvement).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                  </div>

                  <div className={isAr ? 'text-left' : 'text-right'}>
                    <div className={`font-mono tabular-nums font-extrabold text-sm ${
                      m.estAnnule ? 'text-violet-300/40 line-through' : isEntree ? 'text-emerald-300' : 'text-amber-300'
                    }`}>
                      {isEntree ? '+' : '-'}{m.quantite.toLocaleString('fr-FR', { minimumFractionDigits: 1 })} {isAr ? 'ل' : 'L'}
                    </div>
                    <span className="text-[10px] text-violet-300/50">{m.utilisateur}</span>
                  </div>
                </div>
              );
            })
          )}
          </div>
        </div>

      </div>

    </div>
  );
};
