import React, { useState } from 'react';
import { Database, AlertTriangle, ArrowUpRight, ArrowDownLeft, ArrowLeftRight, User, Eye, Search } from 'lucide-react';
import { TankStockDetail } from '../../types/stock';
import { translations, Language } from '../../lib/i18n';

interface CuvesGridProps {
  tanks: TankStockDetail[];
  lang: Language;
  onSelectTank: (tank: TankStockDetail) => void;
  onOpenOperation: (type: 'ENTREE' | 'SORTIE' | 'TRANSFERT', preselectedTankId?: string) => void;
}

export const CuvesGrid: React.FC<CuvesGridProps> = ({
  tanks,
  lang,
  onSelectTank,
  onOpenOperation
}) => {
  const t = translations[lang];
  const [searchTerm, setSearchTerm] = useState('');
  const [filterAlert, setFilterAlert] = useState(false);

  const filteredTanks = tanks.filter(item => {
    const matchesSearch = item.tank.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.tank.code.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesAlert = filterAlert ? item.is_alert : true;
    return matchesSearch && matchesAlert;
  });

  return (
    <div className="space-y-6">
      {/* Controls Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 erp-glass-card p-4 rounded-2xl">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-violet-300/50" />
          <input
            type="text"
            placeholder={t.search}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-sm text-white placeholder-violet-300/40 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setFilterAlert(!filterAlert)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-full border transition-colors flex items-center gap-1.5 cursor-pointer ${
              filterAlert
                ? 'bg-rose-500/20 border-rose-400/35 text-rose-200'
                : 'bg-white/[0.06] border-violet-300/18 text-violet-200 hover:bg-white/[0.12]'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Alertes Seuil (&ge; 85%)</span>
          </button>

          <button
            onClick={() => onOpenOperation('ENTREE')}
            className="px-4 py-2 bg-emerald-600/90 hover:bg-emerald-500 text-white rounded-full text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-xs cursor-pointer"
          >
            <ArrowDownLeft className="w-4 h-4" />
            <span>{t.stockIn}</span>
          </button>

          <button
            onClick={() => onOpenOperation('SORTIE')}
            className="px-4 py-2 bg-white/[0.08] hover:bg-white/[0.15] border border-violet-300/20 text-white rounded-full text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <ArrowUpRight className="w-4 h-4" />
            <span>{t.stockOut}</span>
          </button>

          <button
            onClick={() => onOpenOperation('TRANSFERT')}
            className="px-4 py-2 bg-amber-500/90 hover:bg-amber-400 text-slate-950 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-xs cursor-pointer"
          >
            <ArrowLeftRight className="w-4 h-4" />
            <span>{t.transfer}</span>
          </button>
        </div>
      </div>

      {/* Tanks Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
        {filteredTanks.map((item) => {
          const { tank, current_quantity, fill_percentage, remaining_capacity, is_alert, clients_breakdown } = item;

          // Color scale for fill level
          let liquidColor = 'from-amber-400 to-amber-500';
          if (fill_percentage >= 95) {
            liquidColor = 'from-rose-500 to-rose-600';
          } else if (fill_percentage >= 85) {
            liquidColor = 'from-amber-500 to-orange-500';
          } else if (fill_percentage > 0) {
            liquidColor = 'from-lime-400 to-emerald-500';
          }

          return (
            <div
              key={tank.id}
              className={`erp-glass-surface rounded-2xl transition-all duration-200 flex flex-col justify-between overflow-hidden relative ${
                is_alert ? 'border-amber-400/50 ring-2 ring-amber-400/20' : ''
              }`}
            >
              {/* Card Header */}
              <div className="p-4 border-b border-violet-300/12 flex items-start justify-between bg-white/[0.02]">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-black px-2.5 py-0.5 bg-violet-500/25 border border-violet-300/25 text-white rounded-full">
                      {tank.code}
                    </span>
                    <span className="text-xs font-semibold text-white truncate max-w-[130px]">
                      {tank.name}
                    </span>
                  </div>
                  <span className="text-[11px] text-violet-300/65 block mt-1.5">
                    Capacité: <strong className="text-violet-100 font-mono">{tank.capacity.toLocaleString()} L</strong>
                  </span>
                </div>

                <div className="text-right">
                  <span className={`inline-block font-mono text-sm font-black tabular-nums ${
                    fill_percentage >= 85 ? 'text-rose-300' : 'text-white'
                  }`}>
                    {fill_percentage}%
                  </span>
                  {is_alert && (
                    <span className="flex items-center gap-0.5 text-[10px] text-amber-300 font-bold justify-end mt-0.5">
                      <AlertTriangle className="w-3 h-3 text-amber-300" />
                      Pleine &ge; 85%
                    </span>
                  )}
                </div>
              </div>

              {/* Tank Body / Visual Gauge */}
              <div className="p-4 space-y-4">
                {/* Visual Liquid Indicator */}
                <div className="relative w-full h-18 bg-[#120f1e]/90 rounded-xl overflow-hidden border border-violet-300/15 p-1 flex items-end">
                  <div
                    className={`w-full bg-gradient-to-t ${liquidColor} rounded-lg transition-all duration-500 relative`}
                    style={{ height: `${Math.max(6, fill_percentage)}%` }}
                  >
                    {/* Subtle liquid shine line */}
                    <div className="absolute top-0 inset-x-0 h-1 bg-white/30" />
                  </div>

                  <div className="absolute inset-0 flex items-center justify-between px-3 text-xs font-mono font-bold pointer-events-none">
                    <span className="bg-[#120f1e]/85 px-2 py-0.5 rounded-lg text-white border border-violet-300/15 backdrop-blur-xs">
                      {current_quantity.toLocaleString()} L
                    </span>
                    <span className="bg-[#120f1e]/85 px-2 py-0.5 rounded-lg text-violet-200/80 border border-violet-300/15 backdrop-blur-xs">
                      Reste {remaining_capacity.toLocaleString()} L
                    </span>
                  </div>
                </div>

                {/* Clients Breakdown preview */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-violet-300/65">
                    <span className="flex items-center gap-1">
                      <User className="w-3 h-3" />
                      Producteurs stockés :
                    </span>
                    <span className="font-semibold text-violet-100">{clients_breakdown.length}</span>
                  </div>

                  {clients_breakdown.length > 0 ? (
                    <div className="space-y-1">
                      {clients_breakdown.slice(0, 2).map((c, i) => (
                        <div key={i} className="flex items-center justify-between text-xs bg-[#151126]/80 px-2.5 py-1.5 rounded-xl border border-violet-300/12">
                          <span className="truncate max-w-[140px] text-violet-100 font-medium">
                            {c.party_name}
                          </span>
                          <span className="font-mono font-bold text-amber-300 text-[11px]">
                            {c.quantity} L ({c.percentage_of_tank}%)
                          </span>
                        </div>
                      ))}
                      {clients_breakdown.length > 2 && (
                        <p className="text-[10px] text-violet-300/55 text-right">
                          + {clients_breakdown.length - 2} autre(s) producteur(s)
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="text-[11px] text-violet-300/45 italic py-1.5 text-center bg-[#151126]/50 rounded-xl border border-violet-300/8">
                      Cuve totalement vide
                    </div>
                  )}
                </div>
              </div>

              {/* Card Footer Actions */}
              <div className="p-3 bg-white/[0.02] border-t border-violet-300/12 flex items-center justify-between gap-2">
                <button
                  onClick={() => onSelectTank(item)}
                  className="flex-1 px-3 py-1.5 bg-white/[0.06] hover:bg-white/[0.12] border border-violet-300/18 text-violet-100 rounded-full text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Détails & Fiche</span>
                </button>

                <div className="flex items-center gap-1.5">
                  <button
                    title="Entrée dans cette cuve"
                    onClick={() => onOpenOperation('ENTREE', tank.id)}
                    className="p-1.5 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-400/25 rounded-full transition-colors cursor-pointer"
                  >
                    <ArrowDownLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    title="Sortie de cette cuve"
                    onClick={() => onOpenOperation('SORTIE', tank.id)}
                    className="p-1.5 bg-white/[0.06] hover:bg-white/[0.12] text-violet-200 border border-violet-300/18 rounded-full transition-colors cursor-pointer"
                  >
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
