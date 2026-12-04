import React, { useState } from 'react';
import { Search, Printer, ArrowDownLeft, ArrowUpRight, ArrowLeftRight, XCircle, CheckCircle, FileSpreadsheet } from 'lucide-react';
import { Operation, TankMovement, Party, Tank } from '../../types/stock';
import { translations, Language } from '../../lib/i18n';

interface OperationsListProps {
  operations: Operation[];
  movements: TankMovement[];
  parties: Party[];
  tanks: Tank[];
  currentRole: 'admin' | 'operateur';
  lang: Language;
  onPrintOperation: (operation: Operation, movements: TankMovement[]) => void;
  onCancelOperation?: (operationId: string) => void;
}

export const OperationsList: React.FC<OperationsListProps> = ({
  operations,
  movements,
  parties,
  tanks,
  currentRole,
  lang,
  onPrintOperation,
  onCancelOperation
}) => {
  const t = translations[lang];
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');

  const partyMap = new Map<string, Party>();
  for (const p of parties) partyMap.set(p.id, p);

  const tankMap = new Map<string, Tank>();
  for (const t of tanks) tankMap.set(t.id, t);

  const filtered = operations.filter(op => {
    const party = partyMap.get(op.party_id);
    const matchesSearch = op.doc_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (party?.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (op.notes || '').toLowerCase().includes(searchTerm.toLowerCase());
    const matchesType = typeFilter === 'ALL' || op.type === typeFilter;
    return matchesSearch && matchesType;
  });

  return (
    <div className="space-y-6">
      {/* Controls Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 erp-glass-card p-4 rounded-2xl">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-violet-300/50" />
          <input
            type="text"
            placeholder="Rechercher par N° bon, client, note..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-sm text-white placeholder-violet-300/40 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400"
          />
        </div>

        {/* Type Filter Buttons */}
        <div className="flex items-center gap-1.5 overflow-x-auto">
          {['ALL', 'ENTREE', 'SORTIE', 'TRANSFERT'].map(tp => (
            <button
              key={tp}
              onClick={() => setTypeFilter(tp)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-full transition-colors whitespace-nowrap cursor-pointer ${
                typeFilter === tp
                  ? 'erp-pill-cta text-white'
                  : 'bg-white/[0.06] text-violet-200/80 hover:bg-white/[0.12] border border-violet-300/15'
              }`}
            >
              {tp === 'ALL' && 'Tous les mouvements'}
              {tp === 'ENTREE' && 'Entrées (Réception)'}
              {tp === 'SORTIE' && 'Sorties (Retrait)'}
              {tp === 'TRANSFERT' && 'Transferts'}
            </button>
          ))}
        </div>
      </div>

      {/* Operations Table */}
      <div className="erp-glass-surface rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#251f3f]/90 text-violet-200/80 font-bold border-b border-violet-300/12 uppercase tracking-wider text-[11px]">
              <tr>
                <th className="p-3.5">N° Bon & Date</th>
                <th className="p-3.5">Type Mouvement</th>
                <th className="p-3.5">Producteur / Client</th>
                <th className="p-3.5 text-right">Volume Total</th>
                <th className="p-3.5">Détail des Cuves</th>
                <th className="p-3.5">Statut</th>
                <th className="p-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-violet-300/8">
              {filtered.length > 0 ? (
                filtered.map((op) => {
                  const party = partyMap.get(op.party_id);
                  const opMovements = movements.filter(m => m.operation_id === op.id);

                  return (
                    <tr key={op.id} className="hover:bg-violet-400/[0.06] transition-colors">
                      <td className="p-3.5">
                        <span className="font-mono font-bold text-white block">{op.doc_number}</span>
                        <span className="text-[10px] text-violet-300/55 font-mono">
                          {new Date(op.operation_date).toLocaleString('fr-TN')}
                        </span>
                      </td>

                      <td className="p-3.5">
                        {op.type === 'ENTREE' && (
                          <span className="inline-flex items-center gap-1 font-bold text-emerald-200 bg-emerald-500/15 px-2.5 py-0.5 rounded-full border border-emerald-400/25">
                            <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-300" />
                            Entrée Stock
                          </span>
                        )}
                        {op.type === 'SORTIE' && (
                          <span className="inline-flex items-center gap-1 font-bold text-amber-200 bg-amber-500/15 px-2.5 py-0.5 rounded-full border border-amber-400/25">
                            <ArrowUpRight className="w-3.5 h-3.5 text-amber-300" />
                            Sortie Stock
                          </span>
                        )}
                        {op.type === 'TRANSFERT' && (
                          <span className="inline-flex items-center gap-1 font-bold text-sky-200 bg-sky-500/15 px-2.5 py-0.5 rounded-full border border-sky-400/25">
                            <ArrowLeftRight className="w-3.5 h-3.5 text-sky-300" />
                            Transfert Inter-Cuves
                          </span>
                        )}
                      </td>

                      <td className="p-3.5">
                        <span className="font-bold text-white block">
                          {party?.name || op.party_id}
                        </span>
                        <span className="text-[10px] text-violet-300/60 font-mono">
                          {party?.code || 'CLI'}
                        </span>
                      </td>

                      <td className="p-3.5 text-right font-mono font-black text-amber-300 text-sm tabular-nums">
                        {op.total_quantity.toLocaleString()} L
                      </td>

                      <td className="p-3.5">
                        <div className="space-y-0.5">
                          {opMovements.length > 0 ? (
                            opMovements.map((m, idx) => {
                              const t = tankMap.get(m.tank_id);
                              return (
                                <div key={idx} className="text-[11px] font-mono text-violet-200/80">
                                  <span className="font-bold text-white">{t?.code || m.tank_id}</span>: {m.direction === 'IN' ? '+' : '-'}{m.quantity} L
                                </div>
                              );
                            })
                          ) : (
                            <span className="text-[11px] text-violet-300/45 italic">Mouvement direct</span>
                          )}
                        </div>
                      </td>

                      <td className="p-3.5">
                        <span className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                          op.status === 'VALIDE'
                            ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/25'
                            : 'bg-rose-500/20 text-rose-200 border border-rose-400/25 line-through'
                        }`}>
                          {op.status === 'VALIDE' ? 'Validé' : 'Annulé'}
                        </span>
                      </td>

                      <td className="p-3.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => onPrintOperation(op, opMovements)}
                            className="p-1.5 hover:bg-white/[0.1] text-violet-200 hover:text-white border border-violet-300/18 rounded-lg cursor-pointer transition"
                            title="Imprimer le bon officiel"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>

                          {currentRole === 'admin' && op.status === 'VALIDE' && onCancelOperation && (
                            <button
                              onClick={() => {
                                if (window.confirm(`Confirmer l'annulation du bon ${op.doc_number} ? Cette action réajustera immédiatement le stock.`)) {
                                  onCancelOperation(op.id);
                                }
                              }}
                              className="p-1.5 hover:bg-rose-500/15 text-violet-300/60 hover:text-rose-300 border border-violet-300/18 rounded-lg transition-colors cursor-pointer"
                              title="Annuler ce bon (Admin)"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-violet-300/50 italic">
                    Aucun mouvement trouvé.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
