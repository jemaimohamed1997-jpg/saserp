import React from 'react';
import { X, Printer, Database, AlertTriangle, ArrowDownLeft, ArrowUpRight, User } from 'lucide-react';
import { TankStockDetail, TankMovement, Operation } from '../../types/stock';
import { translations, Language } from '../../lib/i18n';

interface TankDetailModalProps {
  tankDetail: TankStockDetail;
  movements: TankMovement[];
  operations: Operation[];
  lang: Language;
  onClose: () => void;
  onPrint: () => void;
}

export const TankDetailModal: React.FC<TankDetailModalProps> = ({
  tankDetail,
  movements,
  operations,
  lang,
  onClose,
  onPrint
}) => {
  const t = translations[lang];
  const { tank, current_quantity, fill_percentage, remaining_capacity, is_alert, clients_breakdown } = tankDetail;

  // Filter movements for this tank
  const tankMovements = movements.filter(m => m.tank_id === tank.id);
  const opMap = new Map<string, Operation>();
  for (const op of operations) opMap.set(op.id, op);

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="erp-glass-surface rounded-3xl max-w-2xl w-full overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 bg-[#171329]/95 border-b border-violet-300/12 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs font-black px-2.5 py-1 bg-amber-400/90 text-slate-950 rounded-full">
              {tank.code}
            </span>
            <div>
              <h2 className="font-bold text-base">{tank.name}</h2>
              <span className="text-xs text-violet-300/65">Fiche Technique & Relevé de Stock</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onPrint}
              className="p-1.5 hover:bg-white/[0.08] rounded-xl text-violet-200/80 hover:text-white cursor-pointer transition"
              title="Imprimer la fiche de cuve"
            >
              <Printer className="w-4 h-4" />
            </button>
            <button onClick={onClose} className="p-1.5 hover:bg-white/[0.08] rounded-xl text-violet-300/70 hover:text-white cursor-pointer transition">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-6">
          {/* Key Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            <div className="p-3 bg-[#151126]/80 rounded-2xl border border-violet-300/12">
              <span className="text-[11px] text-violet-300/65 block">Capacité Max</span>
              <span className="font-mono font-bold text-white text-sm">{tank.capacity.toLocaleString()} L</span>
            </div>
            <div className="p-3 bg-amber-500/15 rounded-2xl border border-amber-400/25">
              <span className="text-[11px] text-amber-200 block font-semibold">Stock Actuel</span>
              <span className="font-mono font-black text-amber-300 text-base">{current_quantity.toLocaleString()} L</span>
            </div>
            <div className="p-3 bg-[#151126]/80 rounded-2xl border border-violet-300/12">
              <span className="text-[11px] text-violet-300/65 block">Espace Libre</span>
              <span className="font-mono font-bold text-white text-sm">{remaining_capacity.toLocaleString()} L</span>
            </div>
            <div className="p-3 bg-[#151126]/80 rounded-2xl border border-violet-300/12">
              <span className="text-[11px] text-violet-300/65 block">Taux Remplissage</span>
              <span className={`font-mono font-black text-base ${is_alert ? 'text-rose-300' : 'text-white'}`}>
                {fill_percentage}%
              </span>
            </div>
          </div>

          {is_alert && (
            <div className="p-3 bg-amber-500/15 border border-amber-400/25 rounded-2xl flex items-center gap-2.5 text-xs text-amber-200 font-medium">
              <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
              <span>Avertissement : Cette cuve a atteint ou dépassé le seuil de remplissage recommandé (85%).</span>
            </div>
          )}

          {/* Clients breakdown in this tank */}
          <div>
            <h3 className="text-xs font-bold uppercase text-violet-100 mb-3 tracking-wider flex items-center gap-1.5">
              <User className="w-4 h-4 text-amber-300" />
              <span>Producteurs possédant de l'huile dans cette cuve ({clients_breakdown.length})</span>
            </h3>

            {clients_breakdown.length > 0 ? (
              <div className="border border-violet-300/12 rounded-2xl overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#251f3f]/90 text-violet-200/80 border-b border-violet-300/12">
                    <tr>
                      <th className="p-2.5">Code</th>
                      <th className="p-2.5">Producteur / Client</th>
                      <th className="p-2.5 text-right">Quantité Détenue</th>
                      <th className="p-2.5 text-right">Part dans la Cuve</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-violet-300/8">
                    {clients_breakdown.map((c, idx) => (
                      <tr key={idx} className="hover:bg-violet-400/[0.06]">
                        <td className="p-2.5 font-mono text-violet-300/70">{c.party_code}</td>
                        <td className="p-2.5 font-bold text-white">{c.party_name}</td>
                        <td className="p-2.5 text-right font-mono font-bold text-amber-300">{c.quantity} L</td>
                        <td className="p-2.5 text-right font-mono text-violet-200/80">{c.percentage_of_tank}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-xs text-violet-300/50 italic py-3 bg-[#151126]/60 border border-violet-300/10 rounded-xl text-center">
                Aucun client n'a de stock dans cette cuve actuellement.
              </p>
            )}
          </div>

          {/* Historical Movements Log */}
          <div>
            <h3 className="text-xs font-bold uppercase text-violet-100 mb-3 tracking-wider">
              Historique des Mouvements sur cette Cuve ({tankMovements.length})
            </h3>

            {tankMovements.length > 0 ? (
              <div className="border border-violet-300/12 rounded-2xl overflow-hidden max-h-56 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#251f3f]/95 text-violet-200/80 border-b border-violet-300/12 sticky top-0">
                    <tr>
                      <th className="p-2.5">Date</th>
                      <th className="p-2.5">N° Bon</th>
                      <th className="p-2.5">Sens</th>
                      <th className="p-2.5 text-right">Quantité</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-violet-300/8">
                    {tankMovements.map((m, idx) => {
                      const op = opMap.get(m.operation_id);
                      return (
                        <tr key={idx} className="hover:bg-violet-400/[0.06]">
                          <td className="p-2.5 text-violet-300/70 font-mono text-[11px]">
                            {m.created_at ? new Date(m.created_at).toLocaleDateString('fr-TN') : '-'}
                          </td>
                          <td className="p-2.5 font-mono font-semibold text-white">
                            {op?.doc_number || m.notes || m.operation_id}
                          </td>
                          <td className="p-2.5">
                            <span className={`inline-flex items-center gap-1 font-bold ${
                              m.direction === 'IN' ? 'text-emerald-300' : 'text-amber-300'
                            }`}>
                              {m.direction === 'IN' ? <ArrowDownLeft className="w-3.5 h-3.5" /> : <ArrowUpRight className="w-3.5 h-3.5" />}
                              {m.direction === 'IN' ? 'Entrée' : 'Sortie'}
                            </span>
                          </td>
                          <td className="p-2.5 text-right font-mono font-bold text-white">
                            {m.direction === 'IN' ? `+${m.quantity}` : `-${m.quantity}`} L
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-xs text-violet-300/50 italic py-3 bg-[#151126]/60 border border-violet-300/10 rounded-xl text-center">
                Aucun mouvement enregistré pour cette cuve.
              </p>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-white/[0.02] border-t border-violet-300/12 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-white/[0.08] hover:bg-white/[0.15] border border-violet-300/20 text-white rounded-full text-xs font-semibold cursor-pointer transition"
          >
            {t.close}
          </button>
        </div>
      </div>
    </div>
  );
};
