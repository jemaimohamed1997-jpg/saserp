/**
 * Huilerie Jemai (معصرة جماعي) - ERP & Gestion de Stock
 * Complete Oléicole ERP Application backed exclusively by Supabase PostgreSQL + Auth + RBAC
 */
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Menu,
  X,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import {
  supabase,
  isSupabaseConfigured,
  fetchCurrentUserAndProfile,
  signOutSession,
  fetchLiveTanks,
  fetchLiveParties,
  createPartyRecord,
  updatePartyRecord,
  togglePartyActiveRecord,
  fetchLiveOperations,
  fetchLiveTankMovements,
  fetchLiveAppSettings,
  saveLiveOperation,
  getNextBonNumber,
  fetchOliveReceptions,
  createOliveReceptionRecord,
  editOliveReceptionRpc,
  updateOliveReceptionStatusRecord,
  fetchReceptionPayments,
  recordReceptionPaymentRpc,
  fetchProductionBatches,
  createProductionBatchRecord,
  updateProductionBatchOilRecord,
  confirmProductionBatchRpc,
  fetchActiveMalaxeurAssignments,
  assignReceptionToMalaxeurRpc,
  depositProductionToTankRpc,
  fetchSalesVouchers,
  createSalesVoucherRecord,
  markSalesVoucherPaidRpc,
  fetchSalesVoucherPayments,
  recordSalesVoucherPaymentRpc,
  fetchGrignonSales,
  createGrignonSaleRecord,
  updateGrignonSalePayment,
  fetchPurchases,
  createPurchaseRecord,
  updatePurchasePayment,
  fetchPurchasePayments,
  recordPurchasePaymentRpc,
  fetchExpenses,
  createExpenseRecord,
  fetchEmployees,
  createEmployeeRecord,
  updateEmployeeRecord,
  fetchSalaryAdvances,
  recordSalaryAdvanceRpc,
  fetchSalaryPayments,
  recordSalaryPaymentRpc,
  fetchAuditLogs,
  appendAuditLog,
  DEFAULT_APP_SETTINGS,
} from './lib/supabase';
import { generateEntityUuid } from './lib/uuid';
import { getLocalTodayIsoDate } from './lib/dateUtils';
import {
  checkBatchPaymentEligibility,
  findActiveMalaxeurConflict,
} from './lib/triturationWorkflow';
import { calculateTankStocks, calculateClientStocks } from './lib/stockCalculation';
import {
  ADMIN_FULL_PERMISSIONS,
  canAccessModule,
  canPerformAction,
  ModuleKey,
} from './lib/permissions';
import {
  buildSupplierStatementLine,
  buildSalesCustomerStatementLine,
} from './lib/statements';
import {
  exportClientsToExcel,
  exportOliveReceptionsToExcel,
  exportProductionToExcel,
  exportSalesVouchersToExcel,
  exportGrignonsToExcel,
  exportPurchasesToExcel,
  exportPersonnelToExcel,
  exportFinancesToExcel,
} from './lib/export';
import {
  Tank,
  Party,
  Operation,
  TankMovement,
  UserProfile,
  AppSettings,
} from './types/stock';
import {
  OliveReception,
  ReceptionPayment,
  ProductionBatch,
  SalesVoucher,
  SalesVoucherPayment,
  SalesVoucherCreateInput,
  GrignonSale,
  PurchaseBatch,
  PurchasePayment,
  ExpenseItem,
  Employee,
  SalaryAdvance,
  SalaryPayment,
  AuditLog,
  MalaxeurAssignment,
  AssignMalaxeurResult,
} from './types/production';
import { Language, translations } from './lib/i18n';

// Components
import { AppLoginScreen } from './components/Auth/AppLoginScreen';
import { Navbar } from './components/Navbar';
import { Sidebar, ActiveModule, getOrderedSidebarItems } from './components/Sidebar';
import { OliverpaSocialLinks } from './components/OliverpaSocialLinks';
import { GestionDeStockOriginal } from './components/GestionDeStockModule/GestionDeStockOriginal';
import { OliveReceptionsList } from './components/OlivesModule/OliveReceptionsList';
import {
  OliveReceptionModal,
  OliveReceptionCreateInput,
} from './components/OlivesModule/OliveReceptionModal';
import {
  ReceptionPaymentModal,
  ReceptionPaymentSubmitPayload,
} from './components/OlivesModule/ReceptionPaymentModal';
import { ProductionQueue } from './components/ProductionModule/ProductionQueue';
import {
  ProductionEntryModal,
  ProductionBatchCreateInput,
} from './components/ProductionModule/ProductionEntryModal';
import { MalaxageModal } from './components/ProductionModule/MalaxageModal';
import { SalesVouchersList } from './components/BonVenteModule/SalesVouchersList';
import { SaleVoucherModal } from './components/BonVenteModule/SaleVoucherModal';
import {
  SalesVoucherPaymentModal,
  SalesVoucherPaymentSubmitPayload,
} from './components/BonVenteModule/SalesVoucherPaymentModal';
import { SalesCustomerAccountStatement } from './components/BonVenteModule/SalesCustomerAccountStatement';
import { CustomerProductionLedger } from './components/CustomerHistoryModule/CustomerProductionLedger';
import { GrignonsSalesList } from './components/GrignonsModule/GrignonsSalesList';
import {
  GrignonSaleModal,
  GrignonSaleCreateInput,
} from './components/GrignonsModule/GrignonSaleModal';
import { PurchasesList } from './components/PurchasesModule/PurchasesList';
import {
  PurchaseModal,
  PurchaseCreateInput,
} from './components/PurchasesModule/PurchaseModal';
import {
  PurchasePaymentModal,
  PurchasePaymentSubmitPayload,
} from './components/PurchasesModule/PurchasePaymentModal';
import { SupplierAccountStatement } from './components/PurchasesModule/SupplierAccountStatement';
import { FinancesManager, ExpenseCreateInput } from './components/FinancesModule/FinancesManager';
import { ClientsList } from './components/ClientsModule/ClientsList';
import { CustomerAccountStatement } from './components/ClientsModule/CustomerAccountStatement';
import { PersonnelManager } from './components/PersonnelModule/PersonnelManager';
import { EmployeeFormPayload } from './components/PersonnelModule/EmployeeModal';
import { SettingsView } from './components/SettingsModule/SettingsView';
import {
  PrintDocument,
  PrintableDocType,
  PrintFormat,
} from './components/Documents/PrintDocument';
import { OfflineSyncBanner } from './components/OfflineSyncBanner';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { resolveGrignonPricePerKg } from './lib/grignonPricing';
import {
  OfflineQueueItem,
  OfflineErpSnapshot,
  saveCachedProfile,
  loadCachedProfile,
  clearCachedProfile,
  saveOfflineSnapshot,
  loadOfflineSnapshot,
  clearOfflineSnapshot,
  getOfflineQueue,
  enqueueOfflineAction,
  removeOfflineQueueItem,
  processOfflineQueue,
  buildTempParty,
  buildTempOliveReception,
  buildTempSalesVoucher,
  buildTempGrignonSale,
  buildTempPurchase,
  buildTempExpense,
  mergeOptimisticQueueRecords,
  isNetworkLikeError,
} from './lib/offlineQueue';
import { dbService } from './services/db';

function areProfilesEqual(a: UserProfile | null, b: UserProfile | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.id === b.id &&
    a.role === b.role &&
    a.is_active === b.is_active &&
    a.display_name === b.display_name &&
    a.username === b.username &&
    a.updated_at === b.updated_at &&
    JSON.stringify(a.permissions) === JSON.stringify(b.permissions)
  );
}

const DEV_PREVIEW_PROFILE: UserProfile = {
  id: 'dev-preview-admin',
  auth_user_id: 'dev-preview-auth-user',
  email: 'admin@huilerie-jemai.tn',
  username: 'admin',
  display_name: 'Mohamed Jemai (Mode Édition)',
  role: 'admin',
  phone: null,
  is_active: true,
  permissions: ADMIN_FULL_PERMISSIONS,
};

class ErpErrorBoundary extends React.Component<
  { children: React.ReactNode; lang: Language; onReset?: () => void },
  { hasError: boolean; errorMessage: string }
> {
  constructor(props: { children: React.ReactNode; lang: Language; onReset?: () => void }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'Erreur de rendu inattendue.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('[ErpErrorBoundary]', error, info);
  }

  render() {
    if (this.state.hasError) {
      const isAr = this.props.lang === 'ar';
      return (
        <div className="erp-glass-surface rounded-3xl p-6 max-w-xl mx-auto my-8 border border-rose-400/35 text-rose-100 space-y-4">
          <div className="flex items-center gap-3 text-rose-300">
            <AlertTriangle className="w-6 h-6 shrink-0" />
            <h3 className="text-base font-extrabold">
              {isAr ? 'تعذر عرض هذه الواجهة بشكل سليم' : "Erreur d'affichage de ce module"}
            </h3>
          </div>
          <p className="text-xs text-rose-200/85 font-mono break-words">
            {this.state.errorMessage}
          </p>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false, errorMessage: '' });
              this.props.onReset?.();
            }}
            className="px-4 py-2 rounded-full bg-rose-500/80 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
          >
            {isAr ? 'إعادة التحميل' : 'Recharger le module'}
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const [lang, setLang] = useState<Language>('fr');
  const [activeModule, setActiveModule] = useState<ActiveModule>('RECEPTIONS');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Auth State
  const devManualLogoutRef = useRef<boolean>(false);
  const [authChecking, setAuthChecking] = useState<boolean>(true);
  const [currentProfile, setCurrentProfile] = useState<UserProfile | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(false);
  const [loadingData, setLoadingData] = useState<boolean>(false);

  // Action Mutex Locks (anti double-click)
  const paymentSubmitLockRef = useRef<boolean>(false);
  const voucherPayLockRef = useRef<boolean>(false);
  const confirmBatchLockRef = useRef<boolean>(false);

  // Status Notification Banner (replaces window.alert)
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [syncErrorBanner, setSyncErrorBanner] = useState<string | null>(null);

  const showBanner = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    setBanner({ type, message });
    setTimeout(() => {
      setBanner((prev) => (prev?.message === message ? null : prev));
    }, 5000);
  }, []);

  // Core Data (Supabase Single Source of Truth)
  const [tanks, setTanks] = useState<Tank[]>([]);
  const [parties, setParties] = useState<Party[]>([]);
  const [operations, setOperations] = useState<Operation[]>([]);
  const [movements, setMovements] = useState<TankMovement[]>([]);
  const [appSettings, setAppSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);

  const [receptions, setReceptions] = useState<OliveReception[]>([]);
  const [receptionPayments, setReceptionPayments] = useState<ReceptionPayment[]>([]);
  const [productionBatches, setProductionBatches] = useState<ProductionBatch[]>([]);
  const [malaxeurAssignments, setMalaxeurAssignments] = useState<MalaxeurAssignment[]>([]);
  const [salesVouchers, setSalesVouchers] = useState<SalesVoucher[]>([]);
  const [salesVoucherPayments, setSalesVoucherPayments] = useState<SalesVoucherPayment[]>([]);
  const [salesVoucherPaymentsTableMissing, setSalesVoucherPaymentsTableMissing] =
    useState<boolean>(false);
  const [grignonSales, setGrignonSales] = useState<GrignonSale[]>([]);
  const [purchases, setPurchases] = useState<PurchaseBatch[]>([]);
  const [purchasePayments, setPurchasePayments] = useState<PurchasePayment[]>([]);
  const [purchasePaymentsTableMissing, setPurchasePaymentsTableMissing] = useState<boolean>(false);
  const [expenses, setExpenses] = useState<ExpenseItem[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [salaryAdvances, setSalaryAdvances] = useState<SalaryAdvance[]>([]);
  const [salaryPayments, setSalaryPayments] = useState<SalaryPayment[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  // Modal Controls
  const [activeModal, setActiveModal] = useState<
    | null
    | { type: 'OLIVE_RECEPTION' }
    | { type: 'MALAXAGE'; reception: OliveReception }
    | {
        type: 'PRODUCTION_ENTRY';
        reception?: OliveReception;
        batch?: ProductionBatch;
        malaxeurNumber?: number | null;
      }
    | { type: 'SALES_VOUCHER' }
    | { type: 'GRIGNON_SALE' }
    | { type: 'PURCHASE' }
    | { type: 'PRINT'; docType: PrintableDocType; data: any; format?: PrintFormat }
  >(null);
  const [statementView, setStatementView] = useState<
    | null
    | { type: 'CUSTOMER'; partyId?: string }
    | { type: 'SUPPLIER'; supplierKey?: string }
    | { type: 'SALES_CUSTOMER'; customerKey?: string }
  >(null);
  const [activeReceptionForPayment, setActiveReceptionForPayment] = useState<OliveReception | null>(
    null
  );
  const [activePurchaseForPayment, setActivePurchaseForPayment] = useState<PurchaseBatch | null>(
    null
  );
  const [activeSalesVoucherForPayment, setActiveSalesVoucherForPayment] =
    useState<SalesVoucher | null>(null);

  const browserOnline = useOnlineStatus();
  const [offlineQueue, setOfflineQueue] = useState<OfflineQueueItem[]>(() => getOfflineQueue());
  const [isSyncingQueue, setIsSyncingQueue] = useState<boolean>(false);
  const [snapshotCachedAt, setSnapshotCachedAt] = useState<string | null>(null);

  const latestSnapshotDataRef = useRef<OfflineErpSnapshot>({
    cachedAt: '',
    tanks: [],
    parties: [],
    operations: [],
    movements: [],
    appSettings: DEFAULT_APP_SETTINGS,
    receptions: [],
    receptionPayments: [],
    productionBatches: [],
    malaxeurAssignments: [],
    salesVouchers: [],
    salesVoucherPayments: [],
    grignonSales: [],
    purchases: [],
    purchasePayments: [],
    expenses: [],
    employees: [],
    salaryAdvances: [],
    salaryPayments: [],
    auditLogs: [],
  });
  latestSnapshotDataRef.current = {
    cachedAt: snapshotCachedAt || '',
    tanks,
    parties,
    operations,
    movements,
    appSettings,
    receptions,
    receptionPayments,
    productionBatches,
    malaxeurAssignments,
    salesVouchers,
    salesVoucherPayments,
    grignonSales,
    purchases,
    purchasePayments,
    expenses,
    employees,
    salaryAdvances,
    salaryPayments,
    auditLogs,
  };

  const refreshSeqRef = useRef<number>(0);
  const loadedSnapshotProfileIdRef = useRef<string | null>(null);

  const applySnapshotToState = useCallback(
    (snap: OfflineErpSnapshot, queue: OfflineQueueItem[]) => {
      setTanks(snap.tanks || []);
      setParties(mergeOptimisticQueueRecords(snap.parties || [], queue, 'CREATE_PARTY', false));
      setOperations(snap.operations || []);
      setMovements(snap.movements || []);
      if (snap.appSettings) setAppSettings(snap.appSettings);
      setReceptions(
        mergeOptimisticQueueRecords(snap.receptions || [], queue, 'CREATE_OLIVE_RECEPTION')
      );
      setReceptionPayments(snap.receptionPayments || []);
      setProductionBatches(snap.productionBatches || []);
      setMalaxeurAssignments(snap.malaxeurAssignments || []);
      setSalesVouchers(
        mergeOptimisticQueueRecords(snap.salesVouchers || [], queue, 'CREATE_SALES_VOUCHER')
      );
      setSalesVoucherPayments(snap.salesVoucherPayments || []);
      setGrignonSales(
        mergeOptimisticQueueRecords(snap.grignonSales || [], queue, 'CREATE_GRIGNON_SALE')
      );
      setPurchases(mergeOptimisticQueueRecords(snap.purchases || [], queue, 'CREATE_PURCHASE'));
      setPurchasePayments(snap.purchasePayments || []);
      setExpenses(mergeOptimisticQueueRecords(snap.expenses || [], queue, 'CREATE_EXPENSE'));
      setEmployees(snap.employees || []);
      setSalaryAdvances(snap.salaryAdvances || []);
      setSalaryPayments(snap.salaryPayments || []);
      setAuditLogs(snap.auditLogs || []);
      setSnapshotCachedAt(snap.cachedAt || null);
    },
    []
  );

  const clearBusinessState = useCallback(() => {
    setTanks([]);
    setParties([]);
    setOperations([]);
    setMovements([]);
    setReceptions([]);
    setReceptionPayments([]);
    setProductionBatches([]);
    setMalaxeurAssignments([]);
    setSalesVouchers([]);
    setSalesVoucherPayments([]);
    setSalesVoucherPaymentsTableMissing(false);
    setGrignonSales([]);
    setPurchases([]);
    setPurchasePayments([]);
    setPurchasePaymentsTableMissing(false);
    setExpenses([]);
    setEmployees([]);
    setSalaryAdvances([]);
    setSalaryPayments([]);
    setAuditLogs([]);
    setActiveModal(null);
    setStatementView(null);
    setActiveReceptionForPayment(null);
    setActivePurchaseForPayment(null);
    setActiveSalesVoucherForPayment(null);
    setSnapshotCachedAt(null);
    setSyncErrorBanner(null);
  }, []);

  const refreshAllData = useCallback(
    async (silent: boolean = false) => {
      if (!isSupabaseConfigured || !supabase) return;
      const seq = ++refreshSeqRef.current;
      const currentQueue = getOfflineQueue();
      setOfflineQueue(currentQueue);

      const profileId = currentProfile?.id || loadCachedProfile()?.id;
      const isDevPreview =
        import.meta.env.DEV && currentProfile?.id === DEV_PREVIEW_PROFILE.id;

      // Skip unauthenticated remote sync in DEV preview mode unless a real Supabase session exists
      if (isDevPreview) {
        try {
          const { data: sessionData } = await supabase.auth.getSession();
          if (!sessionData?.session) {
            setIsOnline(false);
            setSyncErrorBanner(null);
            const cached = loadOfflineSnapshot(DEV_PREVIEW_PROFILE.id);
            if (cached) applySnapshotToState(cached, currentQueue);
            return;
          }
        } catch {
          setIsOnline(false);
          setSyncErrorBanner(null);
          return;
        }
      }

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setIsOnline(false);
        if (profileId) {
          const cached = loadOfflineSnapshot(profileId);
          if (cached) applySnapshotToState(cached, currentQueue);
        }
        return;
      }

      if (!silent) setLoadingData(true);
      try {
        const labels = [
          'Cuves',
          'Clients',
          'Opérations',
          'Mouvements',
          'Paramètres',
          'Réceptions olives',
          'Règlements réceptions',
          'Lots trituration',
          'Ventes grignons',
          'Achats',
          'Dépenses',
          'Employés',
          'Avances salaires',
          'Paie salaires',
          'Journaux audit',
          'Bons de vente',
          'Règlements achats',
          'Règlements ventes',
          'Affectations malaxeurs',
        ] as const;

        const results = await Promise.allSettled([
          fetchLiveTanks(),
          fetchLiveParties(),
          fetchLiveOperations(),
          fetchLiveTankMovements(),
          fetchLiveAppSettings(currentProfile?.huilerie_id),
          fetchOliveReceptions(),
          fetchReceptionPayments(),
          fetchProductionBatches(),
          fetchGrignonSales(),
          fetchPurchases(),
          fetchExpenses(),
          fetchEmployees(),
          fetchSalaryAdvances(),
          fetchSalaryPayments(),
          fetchAuditLogs(),
          fetchSalesVouchers(),
          fetchPurchasePayments(),
          fetchSalesVoucherPayments(),
          fetchActiveMalaxeurAssignments(),
        ]);

        if (seq !== refreshSeqRef.current) return;

        let anySuccess = false;
        let onlyNetworkErrors = true;
        const failedTables: Array<{ label: string; message: string }> = [];

        const getVal = <T,>(idx: number, fallback: T): T => {
          const r = results[idx];
          if (r.status === 'fulfilled') {
            anySuccess = true;
            return r.value as T;
          }
          if (!isNetworkLikeError(r.reason)) {
            onlyNetworkErrors = false;
          }
          const reasonMsg =
            (r.reason as any)?.message || String(r.reason || 'Erreur inconnue');
          failedTables.push({ label: labels[idx], message: reasonMsg });
          return fallback;
        };

        const current = latestSnapshotDataRef.current;
        const existingSnap = profileId ? loadOfflineSnapshot(profileId) : null;

        const purchasePaymentsRes = getVal<{
          payments: PurchasePayment[];
          tableMissing: boolean;
        }>(16, {
          payments:
            (current.purchasePayments || []).length > 0
              ? current.purchasePayments || []
              : existingSnap?.purchasePayments || [],
          tableMissing: false,
        });
        setPurchasePaymentsTableMissing(purchasePaymentsRes.tableMissing);

        const salesVoucherPaymentsRes = getVal<{
          payments: SalesVoucherPayment[];
          tableMissing: boolean;
        }>(17, {
          payments:
            (current.salesVoucherPayments || []).length > 0
              ? current.salesVoucherPayments || []
              : existingSnap?.salesVoucherPayments || [],
          tableMissing: false,
        });
        setSalesVoucherPaymentsTableMissing(salesVoucherPaymentsRes.tableMissing);

        const nextSnapshot: OfflineErpSnapshot = {
          cachedAt: new Date().toISOString(),
          tanks: getVal<Tank[]>(0, current.tanks.length > 0 ? current.tanks : existingSnap?.tanks || []),
          parties: getVal<Party[]>(1, current.parties.length > 0 ? current.parties : existingSnap?.parties || []),
          operations: getVal<Operation[]>(2, current.operations.length > 0 ? current.operations : existingSnap?.operations || []),
          movements: getVal<TankMovement[]>(3, current.movements.length > 0 ? current.movements : existingSnap?.movements || []),
          appSettings: getVal<AppSettings>(4, current.appSettings || existingSnap?.appSettings || DEFAULT_APP_SETTINGS),
          receptions: getVal<OliveReception[]>(5, current.receptions.length > 0 ? current.receptions : existingSnap?.receptions || []),
          receptionPayments: getVal<ReceptionPayment[]>(6, current.receptionPayments.length > 0 ? current.receptionPayments : existingSnap?.receptionPayments || []),
          productionBatches: getVal<ProductionBatch[]>(7, current.productionBatches.length > 0 ? current.productionBatches : existingSnap?.productionBatches || []),
          malaxeurAssignments: getVal<MalaxeurAssignment[]>(
            18,
            (current.malaxeurAssignments || []).length > 0
              ? (current.malaxeurAssignments || [])
              : existingSnap?.malaxeurAssignments || []
          ),
          salesVouchers: getVal<SalesVoucher[]>(
            15,
            (current.salesVouchers || []).length > 0
              ? (current.salesVouchers || [])
              : existingSnap?.salesVouchers || []
          ),
          salesVoucherPayments: salesVoucherPaymentsRes.payments,
          grignonSales: getVal<GrignonSale[]>(8, current.grignonSales.length > 0 ? current.grignonSales : existingSnap?.grignonSales || []),
          purchases: getVal<PurchaseBatch[]>(9, current.purchases.length > 0 ? current.purchases : existingSnap?.purchases || []),
          purchasePayments: purchasePaymentsRes.payments,
          expenses: getVal<ExpenseItem[]>(10, current.expenses.length > 0 ? current.expenses : existingSnap?.expenses || []),
          employees: getVal<Employee[]>(11, current.employees.length > 0 ? current.employees : existingSnap?.employees || []),
          salaryAdvances: getVal<SalaryAdvance[]>(12, current.salaryAdvances.length > 0 ? current.salaryAdvances : existingSnap?.salaryAdvances || []),
          salaryPayments: getVal<SalaryPayment[]>(13, current.salaryPayments.length > 0 ? current.salaryPayments : existingSnap?.salaryPayments || []),
          auditLogs: getVal<AuditLog[]>(14, current.auditLogs.length > 0 ? current.auditLogs : existingSnap?.auditLogs || []),
        };

        if (!anySuccess) {
          setIsOnline(false);
          if (existingSnap) applySnapshotToState(existingSnap, currentQueue);
          if (onlyNetworkErrors) {
            console.warn('[Supabase Sync] Serveur injoignable — bascule en mode hors-ligne.');
            setSyncErrorBanner(null);
            if (!silent) {
              showBanner(
                lang === 'ar'
                  ? 'الخادم غير متاح حالياً — يتم استخدام البيانات المحلية.'
                  : 'Serveur injoignable — mode hors-ligne actif.',
                'error'
              );
            }
            return;
          }
          const firstErr =
            failedTables[0]?.message ||
            (lang === 'ar' ? 'تعذّر الاتصال بالخادم.' : 'Impossible de contacter le serveur.');
          console.warn('[Supabase Sync Partial/Failure]:', failedTables[0]);
          setSyncErrorBanner(
            lang === 'ar'
              ? `تعذّرت مزامنة البيانات: ${firstErr}`
              : `Échec de synchronisation serveur : ${firstErr}`
          );
          if (!silent) {
            showBanner(
              lang === 'ar'
                ? `تعذّر تحميل البيانات: ${firstErr}`
                : `Échec de chargement serveur : ${firstErr}`,
              'error'
            );
          }
          return;
        }

        if (failedTables.length > 0) {
          const summary = failedTables.map((f) => `${f.label} (${f.message})`).join(' · ');
          console.warn(`[Supabase Sync Partial] ${summary}`);
          setSyncErrorBanner(
            lang === 'ar'
              ? `مزامنة جزئية للبيانات — ${summary}`
              : `Synchronisation partielle — ${summary}`
          );
        } else {
          setSyncErrorBanner(null);
          if (currentProfile?.id) {
            saveOfflineSnapshot(currentProfile.id, nextSnapshot);
          }
        }

        applySnapshotToState(nextSnapshot, currentQueue);
        setIsOnline(true);
      } catch (err: any) {
        if (seq !== refreshSeqRef.current) return;
        setIsOnline(false);
        const cachedProfileId = currentProfile?.id || loadCachedProfile()?.id;
        if (cachedProfileId) {
          const cached = loadOfflineSnapshot(cachedProfileId);
          if (cached) applySnapshotToState(cached, currentQueue);
        }
        const networkErr = isNetworkLikeError(err);
        const msg =
          err?.message ||
          (lang === 'ar' ? 'خطأ في مزامنة الخادم.' : 'Erreur de synchronisation serveur.');
        if (networkErr) {
          console.warn('[Server Sync Offline]:', msg);
          setSyncErrorBanner(null);
        } else {
          console.warn('[Server Sync Exception]:', err);
          setSyncErrorBanner(msg);
        }
        if (!silent) {
          showBanner(msg, 'error');
        }
      } finally {
        if (!silent && seq === refreshSeqRef.current) setLoadingData(false);
      }
    },
    [applySnapshotToState, currentProfile?.id, lang, showBanner]
  );

  const depositPurchasedOilToTank = useCallback(
    async (created: PurchaseBatch, operatorName: string) => {
      if (created.item_type !== 'HUILE_VRAC' || !created.destination_tank_id || !supabase) {
        return;
      }
      const existingOwnParty = parties.find((p) => p.code === 'HUILERIE');
      const ownPartyId = existingOwnParty?.id || generateEntityUuid();
      if (!existingOwnParty) {
        await supabase.from('parties').upsert({
          id: ownPartyId,
          code: 'HUILERIE',
          name: `${appSettings.company_name} (Stock Propre)`,
          is_active: true,
          is_deleted: false,
        });
      }

      const bonRec = await getNextBonNumber('REC');
      const opId = generateEntityUuid();
      const stockOp: Operation = {
        id: opId,
        doc_number: bonRec,
        type: 'ENTREE',
        party_id: ownPartyId,
        operator: operatorName,
        total_quantity: created.quantity,
        notes: `Achat huile compte propre (${created.doc_number} - ${created.supplier_name})`,
        status: 'VALIDE',
        operation_date: new Date().toISOString(),
        allocations: [{ tank_id: created.destination_tank_id, quantity: created.quantity }],
      };
      const stockMvt: TankMovement = {
        id: generateEntityUuid(),
        operation_id: opId,
        tank_id: created.destination_tank_id,
        party_id: ownPartyId,
        direction: 'IN',
        quantity: created.quantity,
        notes: `Stock propre issu de ${created.doc_number}`,
        created_at: new Date().toISOString(),
      };
      await saveLiveOperation(stockOp, [stockMvt]);
    },
    [appSettings.company_name, parties]
  );

  // Sync queued offline mutations to Supabase
  const runOfflineSync = useCallback(
    async (opts: { retryFailed?: boolean; targetId?: string; silentIfEmpty?: boolean } = {}) => {
      if (!currentProfile || !browserOnline) return;
      const before = getOfflineQueue();
      if (before.length === 0) return;

      setIsSyncingQueue(true);
      try {
        const res = await processOfflineQueue(
          {
            createParty: createPartyRecord,
            createOliveReception: createOliveReceptionRecord,
            createSalesVoucher: createSalesVoucherRecord,
            createGrignonSale: createGrignonSaleRecord,
            createPurchase: async (input) => {
              const created = await createPurchaseRecord(input);
              if (created.item_type === 'HUILE_VRAC' && created.destination_tank_id) {
                try {
                  await depositPurchasedOilToTank(created, input.operator || currentProfile.display_name);
                } catch {
                  // Purchase is committed; avoid retrying createPurchaseRecord and duplicating BON-ACH
                }
              }
              return created;
            },
            createExpense: createExpenseRecord,
            appendAudit: appendAuditLog,
          },
          {
            retryFailed: opts.retryFailed ?? true,
            targetId: opts.targetId,
            onQueueChange: setOfflineQueue,
          }
        );

        if (res.syncedCount > 0) {
          await refreshAllData(true);
          showBanner(
            res.failedCount > 0
              ? lang === 'ar'
                ? `تمت مزامنة ${res.syncedCount} عملية، وفشلت ${res.failedCount} عملية.`
                : `${res.syncedCount} opération(s) synchronisée(s), ${res.failedCount} en échec.`
              : lang === 'ar'
                ? `تمت مزامنة ${res.syncedCount} عملية محلية بنجاح.`
                : `${res.syncedCount} opération(s) hors-ligne synchronisée(s) avec succès.`,
            res.failedCount > 0 ? 'error' : 'success'
          );
        } else if (res.failedCount > 0 && !opts.silentIfEmpty) {
          showBanner(
            lang === 'ar'
              ? `تعذرت مزامنة ${res.failedCount} عملية محلية.`
              : `${res.failedCount} opération(s) hors-ligne n'ont pas pu être synchronisées.`,
            'error'
          );
        }
      } finally {
        setIsSyncingQueue(false);
      }
    },
    [browserOnline, currentProfile, depositPurchasedOilToTank, lang, refreshAllData, showBanner]
  );

  // Auto-sync pending items once whenever connectivity + authenticated session become active
  const autoSyncReadyRef = useRef<boolean>(false);
  useEffect(() => {
    const isReady = browserOnline && Boolean(currentProfile);
    if (!isReady) {
      autoSyncReadyRef.current = false;
      return;
    }
    if (!autoSyncReadyRef.current) {
      autoSyncReadyRef.current = true;
      if (getOfflineQueue().some((q) => q.status === 'PENDING')) {
        void runOfflineSync({ retryFailed: false, silentIfEmpty: true });
      }
    }
  }, [browserOnline, currentProfile, runOfflineSync]);

  // Bootstrap Authentication (with offline profile cache fallback)
  useEffect(() => {
    let mounted = true;
    let initialAuthHandled = false;

    const updateProfileSafe = (nextProfile: UserProfile | null) => {
      if (!mounted) return;
      setCurrentProfile((prev) => (areProfilesEqual(prev, nextProfile) ? prev : nextProfile));
    };

    const initAuth = async () => {
      if (!isSupabaseConfigured) {
        if (mounted) {
          if (import.meta.env.DEV && !devManualLogoutRef.current) {
            updateProfileSafe(DEV_PREVIEW_PROFILE);
          }
          setAuthChecking(false);
        }
        return;
      }
      try {
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
          const cachedProf = loadCachedProfile();
          if (mounted && cachedProf) {
            updateProfileSafe(cachedProf);
            const snap = loadOfflineSnapshot(cachedProf.id);
            if (snap) applySnapshotToState(snap, getOfflineQueue());
          } else if (mounted && import.meta.env.DEV && !devManualLogoutRef.current) {
            updateProfileSafe(DEV_PREVIEW_PROFILE);
          }
          return;
        }

        // Attempt to load branding settings if publicly readable
        fetchLiveAppSettings()
          .then((s) => {
            if (mounted && s) setAppSettings(s);
          })
          .catch(() => {});

        const profile = await fetchCurrentUserAndProfile();
        initialAuthHandled = true;
        if (mounted) {
          if (profile) {
            devManualLogoutRef.current = false;
            saveCachedProfile(profile);
            updateProfileSafe(profile);
          } else if (typeof navigator !== 'undefined' && navigator.onLine === false) {
            const cachedProf = loadCachedProfile();
            if (cachedProf) {
              updateProfileSafe(cachedProf);
            } else if (import.meta.env.DEV && !devManualLogoutRef.current) {
              updateProfileSafe(DEV_PREVIEW_PROFILE);
            }
          } else if (import.meta.env.DEV && !devManualLogoutRef.current) {
            updateProfileSafe(DEV_PREVIEW_PROFILE);
          } else {
            clearCachedProfile();
            updateProfileSafe(null);
          }
        }
      } catch {
        const cachedProf = loadCachedProfile();
        if (mounted && cachedProf) {
          updateProfileSafe(cachedProf);
          const snap = loadOfflineSnapshot(cachedProf.id);
          if (snap) applySnapshotToState(snap, getOfflineQueue());
        } else if (mounted && import.meta.env.DEV && !devManualLogoutRef.current) {
          updateProfileSafe(DEV_PREVIEW_PROFILE);
        }
      } finally {
        if (mounted) setAuthChecking(false);
      }
    };

    initAuth();

    if (!supabase) return;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'INITIAL_SESSION' && initialAuthHandled) {
        return;
      }
      if (event === 'SIGNED_OUT' || (!session && (typeof navigator === 'undefined' || navigator.onLine))) {
        if (mounted) {
          if (import.meta.env.DEV && event !== 'SIGNED_OUT' && !devManualLogoutRef.current) {
            updateProfileSafe(DEV_PREVIEW_PROFILE);
            return;
          }
          loadedSnapshotProfileIdRef.current = null;
          clearCachedProfile();
          updateProfileSafe(null);
          clearBusinessState();
        }
      } else if (session && mounted) {
        fetchCurrentUserAndProfile()
          .then((prof) => {
            if (mounted && prof) {
              devManualLogoutRef.current = false;
              saveCachedProfile(prof);
              updateProfileSafe(prof);
            }
          })
          .catch((err) => {
            console.warn('Échec rechargement profil auth:', err);
          });
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [applySnapshotToState, clearBusinessState]);

  // Load ERP Data whenever authenticated profile ID changes (never overwrite live state on token refresh or tab switch)
  const currentProfileId = currentProfile?.id ?? null;
  useEffect(() => {
    if (!currentProfile || !currentProfileId) return;

    let hasCachedSnapshot = false;
    if (loadedSnapshotProfileIdRef.current !== currentProfileId) {
      loadedSnapshotProfileIdRef.current = currentProfileId;
      const cachedSnap = loadOfflineSnapshot(currentProfileId);
      if (cachedSnap) {
        hasCachedSnapshot = true;
        applySnapshotToState(cachedSnap, getOfflineQueue());
      }
    }

    const isDevPreview = import.meta.env.DEV && currentProfileId === DEV_PREVIEW_PROFILE.id;
    void refreshAllData(hasCachedSnapshot || isDevPreview);
    void dbService.initServerSync();
  }, [currentProfileId, currentProfile, applySnapshotToState, refreshAllData]);

  // Ensure activeModule remains accessible to the signed-in user
  useEffect(() => {
    if (!currentProfile) return;
    if (!canAccessModule(currentProfile, activeModule)) {
      const orderedKeys: ModuleKey[] = [
        'RECEPTIONS',
        'PRODUCTION',
        'BON_VENTE',
        'GRIGNONS',
        'PURCHASES',
        'CUVES',
        'FINANCES',
        'CUSTOMER_HISTORY',
        'CLIENTS',
        'PERSONNEL',
        'SETTINGS',
      ];
      const firstAllowed = orderedKeys.find((k) => canAccessModule(currentProfile, k));
      if (firstAllowed) setActiveModule(firstAllowed);
    }
  }, [currentProfile, activeModule]);

  // Live Supabase Realtime sync across all ERP tables once authenticated with a real session
  useEffect(() => {
    const client = supabase;
    if (!client || !currentProfileId) return;
    if (import.meta.env.DEV && currentProfileId === DEV_PREVIEW_PROFILE.id) return;

    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    const scheduleRefresh = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        void refreshAllData(true);
      }, 300);
    };

    const channel = client
      .channel(`erp_live_sync_${currentProfileId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'parties' }, scheduleRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'olive_receptions' }, scheduleRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'reception_payments' }, scheduleRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'production_batches' }, scheduleRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'malaxeur_assignments' }, scheduleRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sales_vouchers' }, scheduleRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sales_voucher_payments' }, scheduleRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'operations' }, scheduleRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tank_movements' }, scheduleRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'grignon_sales' }, scheduleRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'purchases' }, scheduleRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'purchase_payments' }, scheduleRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'expenses' }, scheduleRefresh)
      .subscribe();

    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      void client.removeChannel(channel);
    };
  }, [currentProfileId, refreshAllData]);

  // Update HTML document direction and lang attribute
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  // Logout
  const handleLogout = async () => {
    const profileId = currentProfile?.id;
    if (import.meta.env.DEV) {
      devManualLogoutRef.current = true;
    }
    loadedSnapshotProfileIdRef.current = null;
    clearCachedProfile();
    if (profileId && getOfflineQueue().length === 0) {
      clearOfflineSnapshot(profileId);
    }
    await signOutSession();
    setCurrentProfile(null);
    clearBusinessState();
  };

  // Stock Calculations
  const { tankDetails } = useMemo(
    () =>
      calculateTankStocks(
        tanks,
        parties,
        operations,
        movements,
        appSettings.threshold
      ),
    [tanks, parties, operations, movements, appSettings.threshold]
  );

  const clientStockSummaries = useMemo(
    () => calculateClientStocks(parties, tanks, operations, movements),
    [parties, tanks, operations, movements]
  );

  const queueCount = receptions.filter((r) => r.status === 'EN_FILE').length;
  const alertTanksCount = tankDetails.filter((t) => t.is_alert).length;

  // --------------------------------------------------------------------------
  // ERP HANDLERS (ALL BACKED BY SUPABASE)
  // --------------------------------------------------------------------------
  const handleSaveOliveReception = async (input: OliveReceptionCreateInput) => {
    if (!currentProfile) return;
    if (!canPerformAction(currentProfile, 'RECEPTIONS', 'create')) {
      throw new Error('Permission refusée : création de réception non autorisée.');
    }

    const queueReceptionOffline = (resolvedParty: Party, enqueueNewParty: boolean) => {
      if (enqueueNewParty && input.new_party) {
        enqueueOfflineAction({
          type: 'CREATE_PARTY',
          payload: { name: input.new_party.name, phone: input.new_party.phone },
          tempRecord: resolvedParty,
          summary: `${resolvedParty.code} - ${resolvedParty.name}`,
          operator: currentProfile.display_name,
        });
        setParties((prev) => (prev.some((p) => p.id === resolvedParty.id) ? prev : [...prev, resolvedParty]));
      }

      const recPayload = {
        date: input.date,
        party_id: resolvedParty.id,
        party_name: resolvedParty.name,
        party_code: resolvedParty.code,
        phone: resolvedParty.phone || input.new_party?.phone || undefined,
        vehicle_plate: input.vehicle_plate,
        driver_name: input.driver_name,
        gross_weight_kg: input.gross_weight_kg,
        tare_weight_kg: input.tare_weight_kg,
        net_weight_kg: input.net_weight_kg,
        milling_fee_per_kg: input.milling_fee_per_kg,
        total_milling_fee_tnd: input.total_milling_fee_tnd,
        paid_amount_tnd: 0,
        remaining_amount_tnd: input.total_milling_fee_tnd,
        payment_status: (input.total_milling_fee_tnd <= 0 ? 'PAYE' : 'IMPAYE') as 'PAYE' | 'IMPAYE',
        status: input.status,
        notes: input.notes || null,
        operator: currentProfile.display_name,
      };
      const tempRec = buildTempOliveReception(recPayload);
      enqueueOfflineAction({
        type: 'CREATE_OLIVE_RECEPTION',
        payload: recPayload,
        tempRecord: tempRec,
        summary: `${tempRec.ticket_number} · ${tempRec.party_name} (${tempRec.net_weight_kg} KG)`,
        operator: currentProfile.display_name,
      });
      setOfflineQueue(getOfflineQueue());
      setReceptions((prev) => [tempRec, ...prev]);
      showBanner(
        `Mode Hors-Ligne : Réception ${tempRec.ticket_number} mise en file d'attente.`,
        'success'
      );
      setActiveModal({
        type: 'PRINT',
        docType: 'OLIVE_RECEPTION',
        format: 'A4',
        data: tempRec,
      });
    };

    if (!browserOnline) {
      let resolvedParty: Party | undefined;
      let createdNewTempParty = false;
      if (input.party_id === 'NEW' && input.new_party) {
        resolvedParty = buildTempParty({
          name: input.new_party.name,
          phone: input.new_party.phone,
        });
        createdNewTempParty = true;
      } else {
        resolvedParty = parties.find((p) => p.id === input.party_id);
      }
      if (!resolvedParty) throw new Error('Client / Producteur introuvable.');
      queueReceptionOffline(resolvedParty, createdNewTempParty);
      return;
    }

    let resolvedPartyOnline: Party | undefined;
    let createdReception: OliveReception;
    try {
      if (input.party_id === 'NEW' && input.new_party) {
        resolvedPartyOnline = await createPartyRecord({
          name: input.new_party.name,
          phone: input.new_party.phone,
        });
        setParties((prev) =>
          prev.some((p) => p.id === resolvedPartyOnline!.id) ? prev : [...prev, resolvedPartyOnline!]
        );
      } else {
        resolvedPartyOnline = parties.find((p) => p.id === input.party_id);
      }

      if (!resolvedPartyOnline) {
        throw new Error('Client / Producteur introuvable.');
      }

      createdReception = await createOliveReceptionRecord({
        date: input.date,
        party_id: resolvedPartyOnline.id,
        party_name: resolvedPartyOnline.name,
        party_code: resolvedPartyOnline.code,
        phone: resolvedPartyOnline.phone || input.new_party?.phone || undefined,
        vehicle_plate: input.vehicle_plate,
        driver_name: input.driver_name,
        gross_weight_kg: input.gross_weight_kg,
        tare_weight_kg: input.tare_weight_kg,
        net_weight_kg: input.net_weight_kg,
        milling_fee_per_kg: input.milling_fee_per_kg,
        total_milling_fee_tnd: input.total_milling_fee_tnd,
        paid_amount_tnd: 0,
        remaining_amount_tnd: input.total_milling_fee_tnd,
        payment_status: input.total_milling_fee_tnd <= 0 ? 'PAYE' : 'IMPAYE',
        status: input.status,
        notes: input.notes || null,
        operator: currentProfile.display_name,
      });
    } catch (err) {
      if (isNetworkLikeError(err)) {
        const fallbackParty =
          resolvedPartyOnline ||
          (input.party_id === 'NEW' && input.new_party
            ? buildTempParty({ name: input.new_party.name, phone: input.new_party.phone })
            : parties.find((p) => p.id === input.party_id));
        if (!fallbackParty) throw err;
        queueReceptionOffline(fallbackParty, !resolvedPartyOnline && input.party_id === 'NEW');
        return;
      }
      throw err;
    }

    // Immediate UI state update so the saved reception is visible right away even before refresh settles
    setReceptions((prev) =>
      prev.some((r) => r.id === createdReception.id) ? prev : [createdReception, ...prev]
    );
    showBanner(`Bon de réception ${createdReception.ticket_number} enregistré.`, 'success');
    setActiveModal({
      type: 'PRINT',
      docType: 'OLIVE_RECEPTION',
      format: 'A4',
      data: createdReception,
    });

    // Post-commit best-effort audit, refresh, and Module 5 sync (never triggers duplicate offline queueing)
    void appendAuditLog({
      action: 'RECEPTION_OLIVES',
      module: 'RECEPTIONS',
      record_id: createdReception.id,
      details: `Ticket ${createdReception.ticket_number}: ${createdReception.net_weight_kg} KG (${createdReception.total_milling_fee_tnd.toFixed(
        3
      )} TND) de ${createdReception.party_name}`,
      userName: currentProfile.display_name,
    });
    void refreshAllData(true);
    void dbService.pullFromSupabase();
  };

  const handleEditOliveReception = async (params: {
    receptionId: string;
    date: string;
    partyId: string;
    partyName: string;
    partyCode?: string;
    phone?: string;
    vehiclePlate?: string;
    driverName?: string;
    grossWeightKg: number;
    tareWeightKg: number;
    millingFeePerKg: number;
    notes?: string;
    reason: string;
  }) => {
    if (!currentProfile) return;
    if (params.receptionId.startsWith('off-')) {
      throw new Error(
        lang === 'ar'
          ? 'يجب مزامنة هذا الوصل المحلي مع الخادم أولاً قبل تعديله.'
          : "Ce bon hors-ligne doit d'abord être synchronisé avec le serveur avant modification."
      );
    }
    const updated = await editOliveReceptionRpc(params);
    if (updated?.id) {
      setReceptions((prev) =>
        prev.map((r) => (r.id === updated.id ? { ...r, ...updated } : r))
      );
    }
    void appendAuditLog({
      action: 'MODIF_BON_OLV',
      module: 'RECEPTIONS',
      record_id: params.receptionId,
      details: `Modification BON-OLV (${params.grossWeightKg - params.tareWeightKg} KG). Motif: ${params.reason}`,
      userName: currentProfile.display_name,
    });
    await refreshAllData(true);
    showBanner(
      lang === 'ar'
        ? 'تم تعديل وصل استلام الزيتون وتسجيل التغييرات في السجل.'
        : 'Bon de réception olives modifié avec succès (audit enregistré).',
      'success'
    );
  };

  const handleSendToQueue = async (receptionId: string) => {
    if (!currentProfile || !supabase) return;
    if (receptionId.startsWith('off-')) {
      showBanner(
        lang === 'ar'
          ? 'يجب مزامنة هذا الوصل المحلي أولاً قبل إرساله إلى طابور العصر.'
          : "Ce bon hors-ligne doit d'abord être synchronisé avant l'envoi en file.",
        'error'
      );
      return;
    }
    try {
      const { error } = await supabase
        .from('olive_receptions')
        .update({ status: 'EN_FILE', updated_at: new Date().toISOString() })
        .eq('id', receptionId);
      if (error) throw new Error(error.message);

      setReceptions((prev) =>
        prev.map((r) => (r.id === receptionId ? { ...r, status: 'EN_FILE' } : r))
      );
      void appendAuditLog({
        action: 'ENVOI_FILE_TRITURATION',
        module: 'RECEPTIONS',
        record_id: receptionId,
        details: `Lot ${receptionId} placé en file d'attente de trituration`,
        userName: currentProfile.display_name,
      });
      await refreshAllData(true);
      showBanner(
        lang === 'ar'
          ? 'تمت إحالة الدفعة إلى طابور العصر بنجاح.'
          : 'Lot envoyé en file d’attente de trituration.',
        'success'
      );
    } catch (err: any) {
      showBanner(err?.message || (lang === 'ar' ? 'خطأ أثناء الإرسال إلى الطابور.' : 'Erreur envoi en file.'), 'error');
    }
  };

  const handleConfirmReceptionPayment = async (payload: ReceptionPaymentSubmitPayload) => {
    if (!currentProfile) return;
    if (paymentSubmitLockRef.current) return;
    if (payload.receptionId.startsWith('off-')) {
      throw new Error(
        lang === 'ar'
          ? 'يجب مزامنة هذا الوصل المحلي مع الخادم أولاً قبل تسجيل الخلاص.'
          : "Ce bon hors-ligne doit d'abord être synchronisé avec le serveur avant règlement."
      );
    }
    paymentSubmitLockRef.current = true;
    try {
      const res = await recordReceptionPaymentRpc(payload);
      if (res?.reception?.id) {
        setReceptions((prev) =>
          prev.map((r) => (r.id === res.reception.id ? { ...r, ...res.reception } : r))
        );
      }
      if (res?.payment_id) {
        const localPayment = {
          id: res.payment_id,
          reception_id: payload.receptionId,
          ticket_number: res?.reception?.ticket_number || '',
          party_name: res?.reception?.party_name || '',
          amount_tnd: payload.amountTnd,
          payment_mode: payload.paymentMode,
          reference: payload.reference,
          payment_date: getLocalTodayIsoDate(),
          operator: currentProfile.display_name,
          notes: payload.notes,
          created_at: new Date().toISOString(),
        };
        setReceptionPayments((prev) =>
          prev.some((p) => p.id === res.payment_id) ? prev : [localPayment, ...prev]
        );
      }
      void appendAuditLog({
        action: 'ENCAISSEMENT_RECEPTION',
        module: 'FINANCES',
        record_id: payload.receptionId,
        details: `Règlement ${payload.amountTnd.toFixed(3)} TND (${payload.paymentMode})`,
        userName: currentProfile.display_name,
      });
      await refreshAllData(true);
      showBanner(
        lang === 'ar'
          ? `تم تسجيل قبض مبلغ ${payload.amountTnd.toFixed(3)} د.ت بنجاح.`
          : `Encaissement de ${payload.amountTnd.toFixed(3)} TND enregistré.`,
        'success'
      );
    } finally {
      paymentSubmitLockRef.current = false;
    }
  };

  const handleQuickCreatePartyForModal = async (partyInput: {
    name: string;
    phone?: string;
  }): Promise<Party> => {
    if (!currentProfile) throw new Error('Session requise.');
    if (!browserOnline) {
      const tempParty = buildTempParty(partyInput);
      enqueueOfflineAction({
        type: 'CREATE_PARTY',
        payload: partyInput,
        tempRecord: tempParty,
        summary: `${tempParty.code} - ${tempParty.name}`,
        operator: currentProfile.display_name,
      });
      setOfflineQueue(getOfflineQueue());
      setParties((prev) => (prev.some((p) => p.id === tempParty.id) ? prev : [...prev, tempParty]));
      showBanner(`Producteur ${tempParty.name} ajouté hors-ligne et sélectionné.`, 'success');
      return tempParty;
    }

    let created: Party;
    try {
      created = await createPartyRecord(partyInput);
    } catch (err) {
      if (isNetworkLikeError(err)) {
        const tempParty = buildTempParty(partyInput);
        enqueueOfflineAction({
          type: 'CREATE_PARTY',
          payload: partyInput,
          tempRecord: tempParty,
          summary: `${tempParty.code} - ${tempParty.name}`,
          operator: currentProfile.display_name,
        });
        setOfflineQueue(getOfflineQueue());
        setParties((prev) => (prev.some((p) => p.id === tempParty.id) ? prev : [...prev, tempParty]));
        showBanner(`Producteur ${tempParty.name} ajouté hors-ligne et sélectionné.`, 'success');
        return tempParty;
      }
      throw err;
    }

    setParties((prev) => (prev.some((p) => p.id === created.id) ? prev : [...prev, created]));
    void appendAuditLog({
      action: 'CREATION_CLIENT',
      module: 'RECEPTIONS',
      record_id: created.id,
      details: `Nouveau producteur ajouté depuis Bon de Réception : ${created.code} - ${created.name}`,
      userName: currentProfile.display_name,
    });
    showBanner(`Producteur ${created.name} ajouté et sélectionné.`, 'success');
    return created;
  };

  const handleOpenMalaxage = (reception: OliveReception) => {
    if (!currentProfile) return;
    setActiveModal({ type: 'MALAXAGE', reception });
  };

  const handleAssignMalaxeur = async (params: {
    receptionId: string;
    malaxeurNumber: number;
    releaseExisting: boolean;
    notes?: string;
  }): Promise<AssignMalaxeurResult> => {
    if (!currentProfile) throw new Error('Session requise.');
    if (params.receptionId.startsWith('off-')) {
      throw new Error(
        lang === 'ar'
          ? 'يجب مزامنة وصل الاستلام المحلي مع الخادم أولاً.'
          : "La réception hors-ligne associée doit d'abord être synchronisée avec le serveur."
      );
    }

    const targetReception = receptions.find((r) => r.id === params.receptionId);
    if (!targetReception) {
      throw new Error('Réception introuvable.');
    }

    const isDevPreview =
      import.meta.env.DEV && currentProfile.id === DEV_PREVIEW_PROFILE.id;

    if (!browserOnline || isDevPreview) {
      const conflict = findActiveMalaxeurConflict(
        malaxeurAssignments,
        params.malaxeurNumber,
        params.receptionId
      );
      if (conflict && !params.releaseExisting) {
        return {
          conflict: true,
          malaxeur_number: params.malaxeurNumber,
          existing_party_name: conflict.party_name,
          existing_reception_ticket: conflict.reception_ticket,
          existing_assignment: conflict,
        };
      }

      const nowIso = new Date().toISOString();
      const newAssignment: MalaxeurAssignment = {
        id: generateEntityUuid(),
        malaxeur_number: params.malaxeurNumber,
        reception_id: targetReception.id,
        reception_ticket: targetReception.ticket_number,
        batch_id:
          productionBatches.find((b) => b.reception_id === targetReception.id)?.id || null,
        party_id: targetReception.party_id,
        party_name: targetReception.party_name,
        status: 'ACTIVE',
        assigned_at: nowIso,
        released_at: null,
        assigned_by: currentProfile.display_name,
        released_by: null,
        release_reason: null,
        notes: params.notes || null,
        created_at: nowIso,
        updated_at: nowIso,
      };

      setMalaxeurAssignments((prev) => {
        const cleaned = prev.filter(
          (a) =>
            !(
              a.status === 'ACTIVE' &&
              (a.malaxeur_number === params.malaxeurNumber ||
                a.reception_id === params.receptionId)
            )
        );
        return [...cleaned, newAssignment];
      });
      setReceptions((prev) =>
        prev.map((r) => (r.id === params.receptionId ? { ...r, status: 'EN_COURS' } : r))
      );
      // Preserve Client A's existing batch & oil data untouched; only update malaxeur_status to RELEASED
      setProductionBatches((prev) =>
        prev.map((b) => {
          if (conflict && b.reception_id === conflict.reception_id) {
            return {
              ...b,
              malaxeur_released_at: nowIso,
              malaxeur_status: 'RELEASED',
            };
          }
          if (b.reception_id === params.receptionId) {
            return {
              ...b,
              malaxeur_number: params.malaxeurNumber,
              malaxeur_assigned_at: nowIso,
              malaxeur_status: 'ACTIVE',
            };
          }
          return b;
        })
      );

      showBanner(
        lang === 'ar'
          ? `تم توجيه العجينة (${targetReception.party_name}) إلى المعلف رقم ${params.malaxeurNumber}.`
          : `Pâte de ${targetReception.party_name} affectée au Malaxeur N° ${params.malaxeurNumber}.`,
        'success'
      );

      return {
        conflict: false,
        malaxeur_number: params.malaxeurNumber,
        assignment: newAssignment,
        released_previous: conflict || null,
      };
    }

    const res = await assignReceptionToMalaxeurRpc(params);
    if (res.conflict) {
      return res;
    }

    if (res.assignment) {
      setMalaxeurAssignments((prev) => {
        const filtered = prev.filter(
          (a) =>
            !(
              a.status === 'ACTIVE' &&
              (a.malaxeur_number === params.malaxeurNumber ||
                a.reception_id === params.receptionId)
            )
        );
        return [...filtered, res.assignment!];
      });
    }
    setReceptions((prev) =>
      prev.map((r) => (r.id === params.receptionId ? { ...r, status: 'EN_COURS' } : r))
    );
    void appendAuditLog({
      action: params.releaseExisting ? 'REASSIGNATION_MALAXEUR' : 'AFFECTATION_MALAXEUR',
      module: 'PRODUCTION',
      record_id: params.receptionId,
      details: `${targetReception.ticket_number} (${targetReception.party_name}) -> Malaxeur N° ${params.malaxeurNumber}`,
      userName: currentProfile.display_name,
    });
    await refreshAllData(true);
    showBanner(
      lang === 'ar'
        ? `تم توجيه العجينة (${targetReception.party_name}) إلى المعلف رقم ${params.malaxeurNumber}.`
        : `Lot ${targetReception.ticket_number} affecté au Malaxeur N° ${params.malaxeurNumber} (En cours).`,
      'success'
    );
    return res;
  };

  const handleStartOilEntryFromInProgress = (
    reception: OliveReception,
    existingBatch?: ProductionBatch | null
  ) => {
    const activeAssign = malaxeurAssignments.find(
      (a) => a.status === 'ACTIVE' && a.reception_id === reception.id
    );
    const malaxeurNum =
      existingBatch?.malaxeur_number ?? activeAssign?.malaxeur_number ?? null;
    if (existingBatch) {
      setActiveModal({
        type: 'PRODUCTION_ENTRY',
        reception,
        batch: existingBatch,
        malaxeurNumber: malaxeurNum,
      });
    } else {
      setActiveModal({
        type: 'PRODUCTION_ENTRY',
        reception,
        malaxeurNumber: malaxeurNum,
      });
    }
  };

  const handleStartMillingFromQueue = async (reception: OliveReception) => {
    handleOpenMalaxage(reception);
  };

  const handleSaveProductionBatch = async (batchInput: ProductionBatchCreateInput) => {
    if (!currentProfile) return;
    if (batchInput.reception_id.startsWith('off-')) {
      throw new Error(
        lang === 'ar'
          ? 'يجب مزامنة وصل الاستلام المحلي مع الخادم أولاً.'
          : "La réception hors-ligne associée doit d'abord être synchronisée avec le serveur."
      );
    }
    const activeAssign = malaxeurAssignments.find(
      (a) => a.status === 'ACTIVE' && a.reception_id === batchInput.reception_id
    );
    const enrichedInput: ProductionBatchCreateInput = {
      ...batchInput,
      status: 'EN_COURS',
      is_confirmed: false,
      malaxeur_number: batchInput.malaxeur_number ?? activeAssign?.malaxeur_number ?? null,
      malaxeur_assigned_at: batchInput.malaxeur_assigned_at ?? activeAssign?.assigned_at ?? null,
      malaxeur_status:
        batchInput.malaxeur_number ?? activeAssign?.malaxeur_number ? 'ACTIVE' : 'NON_ASSIGNE',
    };
    const created = await createProductionBatchRecord(enrichedInput);
    setProductionBatches((prev) =>
      prev.some((b) => b.id === created.id) ? prev : [created, ...prev]
    );
    setReceptions((prev) =>
      prev.map((r) => (r.id === batchInput.reception_id ? { ...r, status: 'EN_COURS' } : r))
    );
    void appendAuditLog({
      action: 'SAISIE_HUILE_EN_COURS',
      module: 'PRODUCTION',
      record_id: created.id,
      details: `Lot ${created.ticket_number}: ${created.oil_quantity_entered ?? created.oil_quantity_kg} ${
        created.oil_input_unit || 'KG'
      } (${created.oil_quantity_kg} KG / ${created.oil_quantity_litres} L) — En attente de confirmation Historique`,
      userName: currentProfile.display_name,
    });
    await refreshAllData(true);
    setActiveModal(null);
    showBanner(
      lang === 'ar'
        ? `تم تسجيل كمية الزيت (${created.oil_quantity_litres} ل) بنجاح. تبقى الدفعة قيد العصر حتى التأكيد النهائي.`
        : `Huile enregistrée (${created.oil_quantity_litres} L). Le lot reste En cours jusqu'à confirmation finale dans Historique.`,
      'success'
    );
  };

  const handleUpdateProductionBatchOil = async (params: {
    batchId: string;
    olivesNetKg: number;
    oilInputUnit: 'KG' | 'L';
    oilQuantityEntered: number;
    notes?: string | null;
  }) => {
    if (!currentProfile) return;
    const updated = await updateProductionBatchOilRecord(params);
    setProductionBatches((prev) =>
      prev.map((b) => (b.id === updated.id ? { ...b, ...updated } : b))
    );
    void appendAuditLog({
      action: 'SAISIE_HUILE_HISTORIQUE',
      module: 'PRODUCTION',
      record_id: updated.id,
      details: `Mise à jour huile lot ${updated.ticket_number}: ${params.oilQuantityEntered} ${params.oilInputUnit} (${updated.oil_quantity_kg} KG / ${updated.oil_quantity_litres} L)`,
      userName: currentProfile.display_name,
    });
    await refreshAllData(true);
    showBanner(
      lang === 'ar'
        ? `تم تحديث كمية الزيت (${params.oilQuantityEntered} ${params.oilInputUnit}).`
        : `Quantité d'huile mise à jour (${params.oilQuantityEntered} ${params.oilInputUnit}).`,
      'success'
    );
  };

  const handleConfirmProductionBatch = async (batchId: string) => {
    if (!currentProfile) return;
    if (confirmBatchLockRef.current) return;

    const targetBatch = productionBatches.find((b) => b.id === batchId);
    if (!targetBatch) {
      throw new Error('Lot de trituration introuvable.');
    }
    if (targetBatch.is_confirmed) {
      throw new Error(
        lang === 'ar'
          ? 'تم تأكيد هذه الدفعة مسبقاً ولا يمكن تأكيدها مرتين.'
          : 'Ce lot est déjà confirmé et verrouillé.'
      );
    }
    const paymentCheck = checkBatchPaymentEligibility(targetBatch, receptions);
    if (!paymentCheck.eligible) {
      throw new Error(
        paymentCheck.errorMessage ||
          'لا يمكن تأكيد تسليم الزيت. يجب تسديد معلوم استقبال الزيت أولاً.'
      );
    }

    confirmBatchLockRef.current = true;
    try {
      const confirmed = await confirmProductionBatchRpc(batchId);
      const nowIso = new Date().toISOString();
      setProductionBatches((prev) =>
        prev.map((b) =>
          b.id === batchId
            ? {
                ...b,
                ...confirmed,
                status: 'CONFIRME',
                is_confirmed: true,
                malaxeur_released_at: confirmed?.malaxeur_released_at || nowIso,
                malaxeur_status: b.malaxeur_number ? 'RELEASED' : b.malaxeur_status,
              }
            : b
        )
      );
      setReceptions((prev) =>
        prev.map((r) => (r.id === targetBatch.reception_id ? { ...r, status: 'TERMINE' } : r))
      );
      setMalaxeurAssignments((prev) =>
        prev.filter((a) => a.reception_id !== targetBatch.reception_id && a.batch_id !== batchId)
      );
      void appendAuditLog({
        action: 'CONFIRMATION_TRITURATION',
        module: 'PRODUCTION',
        record_id: batchId,
        details: `Lot ${targetBatch.ticket_number} confirmé et verrouillé définitivement (Malaxeur libéré)`,
        userName: currentProfile.display_name,
      });
      await refreshAllData(true);
      showBanner(
        lang === 'ar'
          ? 'تم تأكيد تسليم الزيت وإقفال الدفعة وتحرير المعلف بنجاح.'
          : 'Lot de trituration confirmé, verrouillé et malaxeur libéré.',
        'success'
      );
    } finally {
      confirmBatchLockRef.current = false;
    }
  };

  const handleSaveSalesVoucher = async (voucherInput: SalesVoucherCreateInput) => {
    if (!currentProfile) return;
    if (!canPerformAction(currentProfile, 'BON_VENTE', 'create')) {
      throw new Error('Permission refusée : création de bon de vente non autorisée.');
    }

    const queueVoucherOffline = () => {
      const tempVoucher = buildTempSalesVoucher(voucherInput);
      enqueueOfflineAction({
        type: 'CREATE_SALES_VOUCHER',
        payload: voucherInput,
        tempRecord: tempVoucher,
        summary: `${tempVoucher.doc_number} · ${tempVoucher.client_name} (${tempVoucher.total_price_tnd.toFixed(
          3
        )} TND)`,
        operator: currentProfile.display_name,
      });
      setOfflineQueue(getOfflineQueue());
      setSalesVouchers((prev) => [tempVoucher, ...prev]);
      showBanner(
        `Mode Hors-Ligne : Bon de vente ${tempVoucher.doc_number} enregistré dans la file locale.`,
        'success'
      );
      setActiveModal({
        type: 'PRINT',
        docType: 'BON_VENTE',
        format: 'RP80',
        data: tempVoucher,
      });
    };

    if (!browserOnline) {
      queueVoucherOffline();
      return;
    }

    let created: SalesVoucher;
    try {
      created = await createSalesVoucherRecord(voucherInput);
    } catch (err) {
      if (isNetworkLikeError(err)) {
        queueVoucherOffline();
        return;
      }
      throw err;
    }

    setSalesVouchers((prev) =>
      prev.some((v) => v.id === created.id) ? prev : [created, ...prev]
    );
    showBanner(`Bon de vente ${created.doc_number} enregistré (sans impact stock).`, 'success');
    setActiveModal({
      type: 'PRINT',
      docType: 'BON_VENTE',
      format: 'RP80',
      data: created,
    });
    void appendAuditLog({
      action: 'CREATION_BON_VENTE',
      module: 'BON_VENTE',
      record_id: created.id,
      details: `Bon ${created.doc_number} pour ${created.client_name}: ${Number(
        created.total_price_tnd
      ).toFixed(3)} TND`,
      userName: currentProfile.display_name,
    });
    void refreshAllData(true);
  };

  const handleMarkSalesVoucherPaid = async (voucherId: string) => {
    if (!currentProfile) return;
    if (voucherPayLockRef.current) return;
    if (!canPerformAction(currentProfile, 'BON_VENTE', 'pay')) {
      throw new Error('Permission refusée : encaissement de bon de vente non autorisé.');
    }
    if (voucherId.startsWith('off-')) {
      throw new Error(
        "Ce bon hors-ligne doit d'abord être synchronisé avant d'être validé en Caisse."
      );
    }
    const existing = salesVouchers.find((v) => v.id === voucherId);
    if (existing?.payment_status === 'PAYE') {
      throw new Error(`Le bon ${existing.doc_number} est déjà payé et comptabilisé en Caisse.`);
    }

    voucherPayLockRef.current = true;
    try {
      const updated = await markSalesVoucherPaidRpc(voucherId, currentProfile.display_name);
      setSalesVouchers((prev) =>
        prev.map((v) => (v.id === updated.id ? { ...v, ...updated } : v))
      );
      void appendAuditLog({
        action: 'ENCAISSEMENT_BON_VENTE',
        module: 'FINANCES',
        record_id: updated.id,
        details: `Bon ${updated.doc_number} (${updated.client_name}) payé et crédité en Caisse : +${Number(
          updated.total_price_tnd
        ).toFixed(3)} TND`,
        userName: currentProfile.display_name,
      });
      await refreshAllData(true);
      showBanner(
        `Bon ${updated.doc_number} marqué Payé (+${Number(updated.total_price_tnd).toFixed(
          3
        )} TND crédités en Caisse).`,
        'success'
      );
    } finally {
      voucherPayLockRef.current = false;
    }
  };

  const handleRecordSalesVoucherPayment = async (payload: SalesVoucherPaymentSubmitPayload) => {
    if (!currentProfile) return;
    if (voucherPayLockRef.current) return;
    if (!canPerformAction(currentProfile, 'BON_VENTE', 'pay')) {
      throw new Error(
        lang === 'ar'
          ? 'صلاحية مرفوضة: تسجيل دفعات وصولات البيع غير مسموح به.'
          : 'Permission refusée : encaissement des bons de vente non autorisé.'
      );
    }
    if (payload.voucherId.startsWith('off-')) {
      throw new Error(
        lang === 'ar'
          ? 'يجب مزامنة هذا الوصل المحلي مع الخادم أولاً قبل تسجيل الدفع.'
          : "Ce bon hors-ligne doit d'abord être synchronisé avec le serveur avant encaissement."
      );
    }

    voucherPayLockRef.current = true;
    try {
      const targetVoucher = salesVouchers.find((v) => v.id === payload.voucherId);
      const res = await recordSalesVoucherPaymentRpc({
        ...payload,
        operator: currentProfile.display_name,
        voucher: targetVoucher,
      });

      if (res?.voucher?.id) {
        setSalesVouchers((prev) =>
          prev.map((v) => (v.id === res.voucher.id ? { ...v, ...res.voucher } : v))
        );
      }
      if (res?.payment?.id) {
        setSalesVoucherPayments((prev) =>
          prev.some((p) => p.id === res.payment.id) ? prev : [res.payment, ...prev]
        );
      }

      void appendAuditLog({
        action: 'REGLEMENT_BON_VENTE',
        module: 'FINANCES',
        record_id: payload.voucherId,
        details: `Encaissement vente ${res?.voucher?.doc_number || payload.voucherId}: +${payload.amountTnd.toFixed(
          3
        )} TND (${payload.paymentMode})`,
        userName: currentProfile.display_name,
      });
      await refreshAllData(true);
      showBanner(
        lang === 'ar'
          ? `تم تسجيل استخلاص مبلغ ${payload.amountTnd.toFixed(3)} د.ت بالصندوق بنجاح.`
          : `Encaissement de ${payload.amountTnd.toFixed(3)} TND enregistré en Caisse.`,
        'success'
      );
    } finally {
      voucherPayLockRef.current = false;
    }
  };

  const handleDepositCustomerOilInTank = async (batch: ProductionBatch, targetTankId: string) => {
    if (!currentProfile) return;
    const res = await depositProductionToTankRpc({ batchId: batch.id, tankId: targetTankId });
    void appendAuditLog({
      action: 'MISE_EN_CUVE_CLIENT',
      module: 'CUSTOMER_HISTORY',
      record_id: res.operation_id || batch.id,
      details: `Huile lot ${batch.ticket_number} (${batch.oil_quantity_litres} L) mise en cuve sous bon ${res.doc_number}`,
      userName: currentProfile.display_name,
    });
    await refreshAllData(true);
    void dbService.pullFromSupabase();
    showBanner(
      `Succès : ${batch.oil_quantity_litres} L déposés en cuve sous le bon ${res.doc_number}.`,
      'success'
    );
  };

  const handleSaveGrignonSale = async (saleInput: GrignonSaleCreateInput) => {
    if (!currentProfile) return;
    if (!canPerformAction(currentProfile, 'GRIGNONS', 'create')) {
      throw new Error('Permission refusée : création vente grignons non autorisée.');
    }

    const queueSaleOffline = () => {
      const tempSale = buildTempGrignonSale(saleInput);
      enqueueOfflineAction({
        type: 'CREATE_GRIGNON_SALE',
        payload: saleInput,
        tempRecord: tempSale,
        summary: `${tempSale.doc_number} · ${tempSale.buyer_name} (${tempSale.net_weight_kg} KG)`,
        operator: currentProfile.display_name,
      });
      setOfflineQueue(getOfflineQueue());
      setGrignonSales((prev) => [tempSale, ...prev]);
      showBanner(
        `Mode Hors-Ligne : Vente ${tempSale.doc_number} enregistrée dans la file de synchronisation.`,
        'success'
      );
      setActiveModal({
        type: 'PRINT',
        docType: 'GRIGNON_SALE',
        format: 'RP80',
        data: tempSale,
      });
    };

    if (!browserOnline) {
      queueSaleOffline();
      return;
    }

    let created: GrignonSale;
    try {
      created = await createGrignonSaleRecord(saleInput);
    } catch (err) {
      if (isNetworkLikeError(err)) {
        queueSaleOffline();
        return;
      }
      throw err;
    }

    setGrignonSales((prev) => (prev.some((s) => s.id === created.id) ? prev : [created, ...prev]));
    const unitPriceKg = resolveGrignonPricePerKg(created);
    setActiveModal({
      type: 'PRINT',
      docType: 'GRIGNON_SALE',
      format: 'A4',
      data: created,
    });
    void appendAuditLog({
      action: 'VENTE_GRIGNONS',
      module: 'GRIGNONS',
      record_id: created.id,
      details: `Bon ${created.doc_number}: ${created.net_weight_kg} KG à ${unitPriceKg.toFixed(
        3
      )} TND/kg vendus à ${created.buyer_name} (${created.total_price_tnd.toFixed(3)} TND)`,
      userName: currentProfile.display_name,
    });
    void refreshAllData(true);
  };

  const handleToggleGrignonPayment = async (saleId: string, nextStatus: 'PAYE' | 'IMPAYE') => {
    if (!currentProfile) return;
    if (saleId.startsWith('off-')) {
      showBanner("Ce bon hors-ligne doit d'abord être synchronisé avant de modifier son paiement.", 'error');
      return;
    }
    try {
      await updateGrignonSalePayment(saleId, nextStatus);
      setGrignonSales((prev) =>
        prev.map((s) => (s.id === saleId ? { ...s, payment_status: nextStatus } : s))
      );
      void appendAuditLog({
        action: 'STATUT_PAIEMENT_GRIGNONS',
        module: 'GRIGNONS',
        record_id: saleId,
        details: `Statut paiement vente ${saleId} passé à ${nextStatus}`,
        userName: currentProfile.display_name,
      });
      await refreshAllData(true);
    } catch (err: any) {
      showBanner(err?.message || 'Erreur mise à jour statut paiement.', 'error');
    }
  };

  const handleSavePurchase = async (purchaseInput: PurchaseCreateInput) => {
    if (!currentProfile) return;
    if (!canPerformAction(currentProfile, 'PURCHASES', 'create')) {
      throw new Error('Permission refusée : enregistrement achat non autorisé.');
    }

    const queuePurchaseOffline = () => {
      const tempPurchase = buildTempPurchase(purchaseInput);
      enqueueOfflineAction({
        type: 'CREATE_PURCHASE',
        payload: purchaseInput,
        tempRecord: tempPurchase,
        summary: `${tempPurchase.doc_number} · ${tempPurchase.supplier_name} (${tempPurchase.total_price_tnd.toFixed(3)} TND)`,
        operator: currentProfile.display_name,
      });
      setOfflineQueue(getOfflineQueue());
      setPurchases((prev) => [tempPurchase, ...prev]);
      showBanner(
        `Mode Hors-Ligne : Achat ${tempPurchase.doc_number} mis en file d'attente.`,
        'success'
      );
      setActiveModal({
        type: 'PRINT',
        docType: 'PURCHASE_RECEIPT',
        format: 'RP80',
        data: tempPurchase,
      });
    };

    if (!browserOnline) {
      queuePurchaseOffline();
      return;
    }

    let created: PurchaseBatch;
    try {
      created = await createPurchaseRecord(purchaseInput);
    } catch (err) {
      if (isNetworkLikeError(err)) {
        queuePurchaseOffline();
        return;
      }
      throw err;
    }

    setPurchases((prev) => (prev.some((p) => p.id === created.id) ? prev : [created, ...prev]));
    setActiveModal({
      type: 'PRINT',
      docType: 'PURCHASE_RECEIPT',
      format: 'A4',
      data: created,
    });
    void appendAuditLog({
      action: 'ACHAT_DIRECT',
      module: 'PURCHASES',
      record_id: created.id,
      details: `Bon ${created.doc_number}: ${created.quantity} ${
        created.item_type === 'OLIVES' ? 'KG' : 'L'
      } auprès de ${created.supplier_name} (${created.total_price_tnd} TND)`,
      userName: currentProfile.display_name,
    });
    try {
      await depositPurchasedOilToTank(created, currentProfile.display_name);
    } catch (tankErr: any) {
      showBanner(
        `Achat ${created.doc_number} enregistré, mais dépôt cuve échoué : ${tankErr?.message || 'Erreur'}`,
        'error'
      );
    }
    void refreshAllData(true);
    void dbService.pullFromSupabase();
  };

  const handleTogglePurchasePayment = async (purchaseId: string, nextStatus: 'PAYE' | 'IMPAYE') => {
    if (!currentProfile) return;
    if (purchaseId.startsWith('off-')) {
      showBanner("Cet achat hors-ligne doit d'abord être synchronisé avant de modifier son paiement.", 'error');
      return;
    }
    try {
      await updatePurchasePayment(purchaseId, nextStatus);
      setPurchases((prev) =>
        prev.map((p) => (p.id === purchaseId ? { ...p, payment_status: nextStatus } : p))
      );
      void appendAuditLog({
        action: 'STATUT_PAIEMENT_ACHAT',
        module: 'PURCHASES',
        record_id: purchaseId,
        details: `Statut paiement achat ${purchaseId} passé à ${nextStatus}`,
        userName: currentProfile.display_name,
      });
      await refreshAllData(true);
    } catch (err: any) {
      showBanner(err?.message || 'Erreur mise à jour statut paiement achat.', 'error');
    }
  };

  const handleRecordPurchasePayment = async (payload: PurchasePaymentSubmitPayload) => {
    if (!currentProfile) return;
    if (!canPerformAction(currentProfile, 'PURCHASES', 'pay')) {
      throw new Error(
        lang === 'ar'
          ? 'صلاحية مرفوضة: تسجيل دفعات المشتريات غير مسموح به.'
          : 'Permission refusée : règlement des achats non autorisé.'
      );
    }
    if (payload.purchaseId.startsWith('off-')) {
      throw new Error(
        lang === 'ar'
          ? 'يجب مزامنة هذا الشراء المحلي مع الخادم أولاً قبل تسجيل الدفع.'
          : "Cet achat hors-ligne doit d'abord être synchronisé avec le serveur avant règlement."
      );
    }

    const targetPurchase = purchases.find((p) => p.id === payload.purchaseId);
    const res = await recordPurchasePaymentRpc({
      ...payload,
      operator: currentProfile.display_name,
      purchase: targetPurchase,
    });

    if (res?.purchase?.id) {
      setPurchases((prev) =>
        prev.map((p) => (p.id === res.purchase.id ? { ...p, ...res.purchase } : p))
      );
    }
    if (res?.payment?.id) {
      setPurchasePayments((prev) =>
        prev.some((p) => p.id === res.payment.id) ? prev : [res.payment, ...prev]
      );
    }

    void appendAuditLog({
      action: 'REGLEMENT_ACHAT_FOURNISSEUR',
      module: 'FINANCES',
      record_id: payload.purchaseId,
      details: `Règlement fournisseur ${res?.purchase?.doc_number || payload.purchaseId}: ${payload.amountTnd.toFixed(
        3
      )} TND (${payload.paymentMode})`,
      userName: currentProfile.display_name,
    });
    await refreshAllData(true);
    showBanner(
      lang === 'ar'
        ? `تم تسجيل دفع مبلغ ${payload.amountTnd.toFixed(3)} د.ت للمزوّد بنجاح.`
        : `Règlement fournisseur de ${payload.amountTnd.toFixed(3)} TND enregistré.`,
      'success'
    );
  };

  const handleAddExpense = async (expenseInput: ExpenseCreateInput) => {
    if (!currentProfile) return;
    if (!canPerformAction(currentProfile, 'FINANCES', 'create')) {
      throw new Error('Permission refusée : ajout de dépense non autorisé.');
    }
    const queueExpenseOffline = () => {
      const tempExp = buildTempExpense(expenseInput);
      enqueueOfflineAction({
        type: 'CREATE_EXPENSE',
        payload: expenseInput,
        tempRecord: tempExp,
        summary: `Charge: ${tempExp.label} (${Number(tempExp.amount_tnd).toFixed(3)} TND)`,
        operator: currentProfile.display_name,
      });
      setOfflineQueue(getOfflineQueue());
      setExpenses((prev) => [tempExp, ...prev]);
      showBanner('Mode Hors-Ligne : Dépense enregistrée dans la file locale.', 'success');
    };

    if (!browserOnline) {
      queueExpenseOffline();
      return;
    }

    let created: ExpenseItem;
    try {
      created = await createExpenseRecord(expenseInput);
    } catch (err) {
      if (isNetworkLikeError(err)) {
        queueExpenseOffline();
        return;
      }
      throw err;
    }

    setExpenses((prev) => (prev.some((e) => e.id === created.id) ? prev : [created, ...prev]));
    showBanner('Dépense enregistrée dans la caisse.', 'success');
    void appendAuditLog({
      action: 'DEPENSE_EXPLOITATION',
      module: 'FINANCES',
      record_id: created.id,
      details: `Charge: ${created.label} (${created.amount_tnd.toFixed(3)} TND) [${created.category}]`,
      userName: currentProfile.display_name,
    });
    void refreshAllData(true);
  };

  const handleAddNewClient = async (client: { name: string; phone?: string; notes?: string }) => {
    if (!currentProfile) return;
    if (!canPerformAction(currentProfile, 'CLIENTS', 'create')) {
      throw new Error('Permission refusée : création client non autorisée.');
    }
    const queueClientOffline = () => {
      const tempParty = buildTempParty(client);
      enqueueOfflineAction({
        type: 'CREATE_PARTY',
        payload: client,
        tempRecord: tempParty,
        summary: `${tempParty.code} - ${tempParty.name}`,
        operator: currentProfile.display_name,
      });
      setOfflineQueue(getOfflineQueue());
      setParties((prev) => [...prev, tempParty]);
      showBanner(`Mode Hors-Ligne : Client ${tempParty.name} mis en file locale.`, 'success');
    };

    if (!browserOnline) {
      queueClientOffline();
      return;
    }

    let created: Party;
    try {
      created = await createPartyRecord(client);
    } catch (err) {
      if (isNetworkLikeError(err)) {
        queueClientOffline();
        return;
      }
      throw err;
    }

    // Immediate UI update so the newly created client appears right away without refresh
    setParties((prev) => (prev.some((p) => p.id === created.id) ? prev : [...prev, created]));
    showBanner(`Client ${created.code} (${created.name}) enregistré.`, 'success');

    // Post-commit best-effort audit, refresh, and Module 5 sync
    void appendAuditLog({
      action: 'CREATION_CLIENT',
      module: 'CLIENTS',
      record_id: created.id,
      details: `Nouveau producteur ${created.code} - ${created.name}`,
      userName: currentProfile.display_name,
    });
    void refreshAllData(true);
    void dbService.pullFromSupabase();
  };

  const handleUpdateClient = async (
    partyId: string,
    updates: { name: string; phone?: string; notes?: string }
  ) => {
    if (!currentProfile) return;
    const updated = await updatePartyRecord(partyId, updates);
    setParties((prev) => prev.map((p) => (p.id === partyId ? { ...p, ...updated } : p)));
    void appendAuditLog({
      action: 'MODIFICATION_CLIENT',
      module: 'CLIENTS',
      record_id: partyId,
      details: `Fiche client mise à jour : ${updates.name}`,
      userName: currentProfile.display_name,
    });
    void refreshAllData(true);
    void dbService.pullFromSupabase();
    showBanner('Fiche client mise à jour.', 'success');
  };

  const handleToggleClientActive = async (partyId: string, nextActive: boolean) => {
    if (!currentProfile) return;
    const updated = await togglePartyActiveRecord(partyId, nextActive);
    setParties((prev) => prev.map((p) => (p.id === partyId ? { ...p, ...updated } : p)));
    void appendAuditLog({
      action: nextActive ? 'REACTIVATION_CLIENT' : 'ARCHIVAGE_CLIENT',
      module: 'CLIENTS',
      record_id: partyId,
      details: `Statut client passé à ${nextActive ? 'ACTIF' : 'ARCHIVÉ'}`,
      userName: currentProfile.display_name,
    });
    void refreshAllData(true);
    void dbService.pullFromSupabase();
  };

  // Personnel & Payroll Handlers
  const handleCreateEmployee = async (payload: EmployeeFormPayload) => {
    if (!currentProfile) return;
    const created = await createEmployeeRecord(payload);
    setEmployees((prev) => (prev.some((e) => e.id === created.id) ? prev : [...prev, created]));
    void appendAuditLog({
      action: 'CREATION_EMPLOYE',
      module: 'PERSONNEL',
      record_id: created.id,
      details: `Employé ${created.code} - ${created.full_name} (${created.base_salary_tnd.toFixed(3)} TND/mois)`,
      userName: currentProfile.display_name,
    });
    await refreshAllData(true);
    showBanner(`Employé ${created.full_name} ajouté.`, 'success');
  };

  const handleUpdateEmployee = async (id: string, payload: EmployeeFormPayload) => {
    if (!currentProfile) return;
    const updated = await updateEmployeeRecord(id, payload);
    setEmployees((prev) => prev.map((e) => (e.id === id ? { ...e, ...updated } : e)));
    void appendAuditLog({
      action: 'MODIFICATION_EMPLOYE',
      module: 'PERSONNEL',
      record_id: id,
      details: `Mise à jour fiche employé ${payload.full_name}`,
      userName: currentProfile.display_name,
    });
    await refreshAllData(true);
    showBanner('Fiche employé mise à jour.', 'success');
  };

  const handleRecordAdvance = async (params: {
    employeeId: string;
    amountTnd: number;
    advanceDate: string;
    paymentMode: 'ESPECES' | 'CHEQUE' | 'VIREMENT';
    notes?: string;
  }) => {
    if (!currentProfile) throw new Error('Session requise.');
    const adv = await recordSalaryAdvanceRpc(params);
    await appendAuditLog({
      action: 'AVANCE_SALAIRE',
      module: 'PERSONNEL',
      record_id: adv.id,
      details: `Avance ${adv.doc_number} de ${params.amountTnd.toFixed(3)} TND (${params.paymentMode})`,
      userName: currentProfile.display_name,
    });
    await refreshAllData(true);
    showBanner(`Avance ${adv.doc_number} enregistrée.`, 'success');
    return adv;
  };

  const handleRecordSettlement = async (params: {
    employeeId: string;
    periodMonth: string;
    paymentDate: string;
    paymentMode: 'ESPECES' | 'CHEQUE' | 'VIREMENT';
    notes?: string;
  }) => {
    if (!currentProfile) throw new Error('Session requise.');
    const pay = await recordSalaryPaymentRpc(params);
    await appendAuditLog({
      action: 'REGLEMENT_SALAIRE',
      module: 'PERSONNEL',
      record_id: pay.id,
      details: `Règlement paie ${pay.doc_number} (${params.periodMonth}) : Net ${Number(
        pay.net_paid_tnd
      ).toFixed(3)} TND`,
      userName: currentProfile.display_name,
    });
    await refreshAllData(true);
    showBanner(`Salaire réglé (${pay.doc_number}).`, 'success');
    return pay;
  };

  // --------------------------------------------------------------------------
  // RENDER STATES: CONFIG CHECK / AUTH CHECK / LOGIN SCREEN
  // --------------------------------------------------------------------------
  if (!isSupabaseConfigured && !(import.meta.env.DEV && currentProfile)) {
    return (
      <div
        dir={lang === 'ar' ? 'rtl' : 'ltr'}
        className="min-h-screen bg-[#120f1d] text-violet-50 flex items-center justify-center p-6 relative overflow-hidden"
      >
        <div className="max-w-lg w-full erp-glass-surface rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-3 text-violet-300">
            <AlertTriangle className="w-7 h-7 shrink-0" />
            <h1 className="text-lg font-extrabold">
              {lang === 'ar' ? 'إعداد الاتصال بالخادم مطلوب' : 'Configuration Serveur Requise'}
            </h1>
          </div>
          <p className="text-xs text-violet-200/80 leading-relaxed">
            {lang === 'ar'
              ? 'يرجى ضبط متغيرات البيئة الخاصة بالخادم قبل تشغيل المنظومة.'
              : 'Les variables d’environnement de connexion au serveur ne sont pas configurées. Aucune donnée fictive n’est chargée en local.'}
          </p>
        </div>
      </div>
    );
  }

  if (authChecking) {
    return (
      <div
        dir={lang === 'ar' ? 'rtl' : 'ltr'}
        className="min-h-screen bg-[#120f1d] text-violet-50 flex flex-col items-center justify-center gap-3"
      >
        <Loader2 className="w-8 h-8 animate-spin text-violet-400" />
        <p className="text-xs font-semibold text-violet-200/80">
          {lang === 'ar' ? 'جاري التحقق من الجلسة الآمنة...' : 'Vérification de la session sécurisée...'}
        </p>
      </div>
    );
  }

  if (!currentProfile) {
    return (
      <AppLoginScreen
        companyName={appSettings.company_name}
        arabicSubtitle={appSettings.arabic_subtitle}
        logoUrl={appSettings.logo_url}
        lang={lang}
        onToggleLanguage={() => setLang((l) => (l === 'fr' ? 'ar' : 'fr'))}
        onAuthenticated={(prof) => setCurrentProfile(prof)}
      />
    );
  }

  const mobileNavItems = getOrderedSidebarItems(lang, queueCount, alertTanksCount).filter((item) =>
    canAccessModule(currentProfile, item.id)
  );
  const currentModuleItem = mobileNavItems.find((i) => i.id === activeModule);

  return (
    <div className="min-h-screen bg-[#120f1d] flex flex-col text-violet-50 font-sans selection:bg-violet-500/35 relative overflow-x-hidden">
      {/* Subtle Ambient Glassy Violet Glows */}
      <div className="no-print fixed inset-0 pointer-events-none z-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(139,92,246,0.16),_transparent_48%),radial-gradient(ellipse_at_bottom_left,_rgba(79,70,229,0.12),_transparent_52%)]" />
      <div className="no-print fixed inset-0 pointer-events-none z-0 erp-dot-grid opacity-30" />

      {/* Top Navbar */}
      <Navbar
        settings={appSettings}
        currentProfile={currentProfile}
        lang={lang}
        isOnline={isOnline}
        browserOnline={browserOnline}
        pendingOfflineCount={offlineQueue.length}
        onToggleLanguage={() => setLang((l) => (l === 'fr' ? 'ar' : 'fr'))}
        onLogout={handleLogout}
      />

      {/* Mobile Menu Bar */}
      <div className="no-print md:hidden bg-[#181428]/90 backdrop-blur-md text-violet-50 px-4 py-2.5 flex items-center justify-between border-b border-violet-300/10 relative z-20">
        <button
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          className="flex items-center gap-2 text-xs font-bold text-violet-300 py-1 cursor-pointer"
        >
          {isMobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          <span>{lang === 'ar' ? 'القائمة الرئيسية (11 وحدة)' : 'Menu ERP (11 Modules)'}</span>
        </button>
        <span className="text-[11px] text-violet-200/80 font-semibold truncate max-w-[180px]">
          {currentModuleItem ? `${currentModuleItem.num}. ${currentModuleItem.label}` : ''}
        </span>
      </div>

      {/* Main Layout Area */}
      <div className="flex-1 flex flex-row relative z-10">
        {/* Desktop Sidebar */}
        <Sidebar
          activeModule={activeModule}
          currentProfile={currentProfile}
          lang={lang}
          queueCount={queueCount}
          alertTanksCount={alertTanksCount}
          onSelectModule={(m) => {
            setActiveModule(m);
            setIsMobileMenuOpen(false);
          }}
        />

        {/* Mobile Slide-in Drawer */}
        {isMobileMenuOpen && (
          <div className="fixed inset-0 z-50 md:hidden bg-black/70 backdrop-blur-xs flex">
            <div
              className={`w-72 erp-glass-rail h-full p-4 overflow-y-auto flex flex-col ${
                lang === 'ar' ? 'border-l' : 'border-r'
              } border-violet-300/15 shadow-2xl`}
            >
              <div className="flex items-center justify-between pb-3 border-b border-violet-300/10 mb-3">
                <span className="font-bold text-xs uppercase text-violet-300 tracking-wider">
                  {lang === 'ar' ? 'تصفّح وحدات المنظومة' : 'Navigation ERP'}
                </span>
                <button
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="p-1 rounded-lg text-violet-300/70 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-1">
                {mobileNavItems.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => {
                      setActiveModule(item.id);
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full ${
                      lang === 'ar' ? 'text-right' : 'text-left'
                    } px-3.5 py-2.5 rounded-2xl text-xs font-semibold flex items-center justify-between cursor-pointer transition ${
                      activeModule === item.id
                        ? 'bg-[#2c2548] text-white font-bold border border-violet-400/25 shadow-md'
                        : 'text-[#a39dc2] hover:bg-violet-400/[0.08] hover:text-white'
                    }`}
                  >
                    <span>
                      {item.num}. {item.label}
                    </span>
                    {item.badge && (
                      <span className="text-[10px] bg-violet-500/25 text-violet-100 border border-violet-400/30 px-2 py-0.5 rounded-full font-bold">
                        {item.badge}
                      </span>
                    )}
                  </button>
                ))}
              </div>

              <div className="mt-auto pt-4 border-t border-violet-300/10">
                <OliverpaSocialLinks variant="sidebar" lang={lang} />
                <a
                  href="https://nexvision.taplink.bio/"
                  target="_blank"
                  rel="noopener noreferrer"
                  dir="ltr"
                  title="NEXVISION"
                  className="group flex flex-col items-center gap-2 px-3 py-3 rounded-2xl bg-[#130f21]/85 hover:bg-[#19142b] border border-violet-300/12 hover:border-violet-400/40 transition-all shadow-sm"
                >
                  <span className="block text-[9px] font-bold uppercase tracking-[0.22em] text-violet-300/70 group-hover:text-violet-200 transition-colors">
                    POWERED BY
                  </span>
                  <img
                    src="/assets/aistudio/Gemini_Generated_Image_u4eitzu4eitzu4ei_bea64e2d.jfif"
                    alt="NEXVISION - Next Generation Vision"
                    className="w-full max-w-[175px] h-auto rounded-lg object-contain transition-transform duration-200 group-hover:scale-[1.03]"
                  />
                </a>
              </div>
            </div>
            <div className="flex-1" onClick={() => setIsMobileMenuOpen(false)} />
          </div>
        )}

        {/* Workspace View */}
        <main className="flex-1 p-3 sm:p-6 lg:p-8 overflow-y-auto max-w-7xl mx-auto w-full">
          {/* Mode Hors-Ligne & Sync Queue Banner (F7) */}
          <OfflineSyncBanner
            browserOnline={browserOnline}
            queue={offlineQueue}
            isSyncing={isSyncingQueue}
            cachedAt={snapshotCachedAt}
            lang={lang}
            onSyncAll={() => void runOfflineSync({ retryFailed: true })}
            onRetryItem={(itemId) => void runOfflineSync({ retryFailed: true, targetId: itemId })}
            onRemoveItem={(itemId) => {
              const next = removeOfflineQueueItem(itemId);
              setOfflineQueue(next);
              const cachedSnap = loadOfflineSnapshot(currentProfile.id);
              if (cachedSnap) applySnapshotToState(cachedSnap, next);
            }}
          />

          {/* Persistent Sync Error Banner */}
          {syncErrorBanner && (
            <div className="mb-4 px-4 py-3 rounded-2xl border bg-rose-500/15 border-rose-400/30 text-rose-100 text-xs font-bold flex items-center justify-between gap-2 backdrop-blur-md">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0" />
                <span>{syncErrorBanner}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void refreshAllData(false)}
                  className="px-3 py-1 bg-rose-500/80 hover:bg-rose-500 text-white rounded-xl text-[11px] font-bold cursor-pointer"
                >
                  {lang === 'ar' ? 'إعادة المحاولة' : 'Réessayer'}
                </button>
                <button
                  type="button"
                  onClick={() => setSyncErrorBanner(null)}
                  className="text-current opacity-70 hover:opacity-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* Global inline notification banner */}
          {banner && (
            <div
              className={`mb-4 px-4 py-3 rounded-2xl border text-xs font-bold flex items-center justify-between gap-2 backdrop-blur-md ${
                banner.type === 'success'
                  ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-100'
                  : 'bg-rose-500/15 border-rose-400/30 text-rose-100'
              }`}
            >
              <div className="flex items-center gap-2">
                {banner.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0" />
                )}
                <span>{banner.message}</span>
              </div>
              <button
                type="button"
                onClick={() => setBanner(null)}
                className="text-current opacity-65 hover:opacity-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Header Summary for Active Module (except CUVES which has its own Header) */}
          {activeModule !== 'CUVES' && (
            <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                  {activeModule === 'RECEPTIONS' && '1. ' + translations[lang].receptionTitle}
                  {activeModule === 'PRODUCTION' && '2. ' + translations[lang].productionTitle}
                  {activeModule === 'BON_VENTE' &&
                    '3. ' + (lang === 'ar' ? 'وصولات البيع' : 'Bon de vente')}
                  {activeModule === 'GRIGNONS' && '4. ' + translations[lang].grignonsTitle}
                  {activeModule === 'PURCHASES' &&
                    '5. ' +
                      (lang === 'ar'
                        ? 'سجل مشتريات المعصرة (زيتون وزيت)'
                        : 'Achats et Fournisseurs (BON-ACH)')}
                  {activeModule === 'FINANCES' &&
                    '7. ' +
                      (lang === 'ar'
                        ? 'الصندوق والمالية العامة للمعصرة'
                        : 'Caisse & Gestion Financière ERP')}
                  {activeModule === 'CUSTOMER_HISTORY' && '8. ' + translations[lang].customerHistoryTitle}
                  {activeModule === 'CLIENTS' &&
                    '9. ' +
                      (lang === 'ar'
                        ? 'دليل الحرفاء وأرصدة المخزون'
                        : 'Répertoires Clients & Soldes de Stock')}
                  {activeModule === 'PERSONNEL' &&
                    '10. ' +
                      (lang === 'ar'
                        ? 'إدارة الموظفين والتسبقات والأجور'
                        : 'Gestion du Personnel, Avances & Paie')}
                  {activeModule === 'SETTINGS' &&
                    '11. ' +
                      (lang === 'ar'
                        ? 'الإعدادات والمستخدمون'
                        : 'Paramètres & Utilisateurs')}
                </h2>
                <p className="text-xs sm:text-sm text-violet-200/70 mt-0.5">
                  {activeModule === 'RECEPTIONS' &&
                    (lang === 'ar'
                      ? 'وزن الزيتون الإجمالي والفارغ والصافي، تعديل وصولات الاستلام ومتابعة المستحقات'
                      : 'Pesée brute/tare/net, modification auditée BON-OLV et règlements de caisse')}
                  {activeModule === 'PRODUCTION' && translations[lang].productionSubtitle}
                  {activeModule === 'BON_VENTE' &&
                    (lang === 'ar'
                      ? 'إنشاء وطباعة وتحصيل وصولات البيع المستقلة عن المخزون'
                      : 'Création, impression et encaissement de bons de vente indépendants du stock')}
                  {activeModule === 'GRIGNONS' && translations[lang].grignonsSubtitle}
                  {activeModule === 'PURCHASES' &&
                    (lang === 'ar'
                      ? 'مشتريات الزيتون والزيت مباشرة لحساب المعصرة الخاص'
                      : 'Achats directs d’olives et d’huile pour compte propre de l’huilerie')}
                  {activeModule === 'FINANCES' &&
                    (lang === 'ar'
                      ? 'مطابقة المقبوضات الفعلية، وصولات البيع، المشتريات، المصاريف وأجور العمال'
                      : 'Rapprochement encaissements réels, bons de vente, achats, dépenses et paie du personnel')}
                  {activeModule === 'CUSTOMER_HISTORY' && translations[lang].customerHistorySubtitle}
                  {activeModule === 'CLIENTS' &&
                    (lang === 'ar'
                      ? 'بطاقات الفلاحين والحرفاء مع التمييز بالرمز ومتابعة الأرصدة حسب كل خزان'
                      : 'Fiches producteurs (noms similaires distingués par CLI-xxx) et soldes par cuve')}
                  {activeModule === 'PERSONNEL' &&
                    (lang === 'ar'
                      ? 'الموظفون، تسبقات الأجور المؤرخة، احتساب الصافي وتسوية الخلاص الشهري'
                      : 'Employés, avances sur salaires datées (BON-ADV), calcul du net et règlement mensuel (BON-PAY)')}
                  {activeModule === 'SETTINGS' &&
                    (lang === 'ar'
                      ? 'شعار المعصرة، إدارة حسابات المستخدمين والصلاحيات وسجل التدقيق'
                      : 'Logo de l’entreprise, gestion des comptes utilisateurs et traçabilité')}
                </p>
              </div>

              <button
                type="button"
                onClick={() => refreshAllData(false)}
                disabled={loadingData}
                className="no-print px-3.5 py-2 bg-[#231e3a]/85 hover:bg-[#2d264b] border border-violet-300/15 rounded-full text-xs font-bold text-violet-100 flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50 transition-all"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-violet-300 ${loadingData ? 'animate-spin' : ''}`} />
                <span>{lang === 'ar' ? 'تحديث' : 'Actualiser'}</span>
              </button>
            </div>
          )}

          <ErpErrorBoundary key={activeModule} lang={lang} onReset={() => void refreshAllData(false)}>
          {/* 1. RECEPTION OLIVES */}
          {activeModule === 'RECEPTIONS' && canAccessModule(currentProfile, 'RECEPTIONS') && (
            <OliveReceptionsList
              receptions={receptions}
              parties={parties}
              currentOperator={currentProfile.display_name}
              lang={lang}
              canCreate={canPerformAction(currentProfile, 'RECEPTIONS', 'create')}
              canEdit={canPerformAction(currentProfile, 'RECEPTIONS', 'edit')}
              canPay={canPerformAction(currentProfile, 'RECEPTIONS', 'pay')}
              canExport={canPerformAction(currentProfile, 'RECEPTIONS', 'export')}
              onNewReception={() => setActiveModal({ type: 'OLIVE_RECEPTION' })}
              onEditReception={handleEditOliveReception}
              onSendToQueue={handleSendToQueue}
              onPrintA4={(rec) =>
                setActiveModal({ type: 'PRINT', docType: 'OLIVE_RECEPTION', data: rec, format: 'A4' })
              }
              onPrintRP80={(rec) =>
                setActiveModal({ type: 'PRINT', docType: 'OLIVE_RECEPTION', data: rec, format: 'RP80' })
              }
              onConfirmPayment={handleConfirmReceptionPayment}
              onExportExcel={() => exportOliveReceptionsToExcel(receptions, appSettings.company_name)}
            />
          )}

          {/* 2. TRITURATION */}
          {activeModule === 'PRODUCTION' && canAccessModule(currentProfile, 'PRODUCTION') && (
            <ProductionQueue
              queueReceptions={receptions.filter((r) => r.status === 'EN_FILE')}
              inProgressReceptions={receptions.filter((r) => r.status === 'EN_COURS')}
              allReceptions={receptions}
              productionBatches={productionBatches}
              malaxeurAssignments={malaxeurAssignments}
              isLoadingHistory={loadingData}
              historyError={syncErrorBanner}
              canCreate={canPerformAction(currentProfile, 'PRODUCTION', 'create')}
              canEdit={canPerformAction(currentProfile, 'PRODUCTION', 'edit')}
              canConfirm={canPerformAction(currentProfile, 'PRODUCTION', 'confirm')}
              canExport={canPerformAction(currentProfile, 'PRODUCTION', 'export')}
              lang={lang}
              onOpenMalaxage={handleOpenMalaxage}
              onStartOilEntry={handleStartOilEntryFromInProgress}
              onStartMilling={handleStartMillingFromQueue}
              onEditBatchOil={(batch) =>
                setActiveModal({
                  type: 'PRODUCTION_ENTRY',
                  batch,
                  malaxeurNumber: batch.malaxeur_number ?? null,
                })
              }
              onConfirmBatch={handleConfirmProductionBatch}
              onPrintBatch={(b) =>
                setActiveModal({ type: 'PRINT', docType: 'PRODUCTION_TICKET', data: b, format: 'A4' })
              }
              onPrintBatchTicket={(b) =>
                setActiveModal({ type: 'PRINT', docType: 'PRODUCTION_TICKET', data: b, format: 'RP80' })
              }
              onExportExcel={() => exportProductionToExcel(productionBatches, appSettings.company_name)}
            />
          )}

          {/* 3. BON DE VENTE */}
          {activeModule === 'BON_VENTE' && canAccessModule(currentProfile, 'BON_VENTE') && (
            <SalesVouchersList
              vouchers={salesVouchers}
              voucherPayments={salesVoucherPayments}
              legacyPayeFallback={salesVoucherPaymentsTableMissing}
              canCreate={canPerformAction(currentProfile, 'BON_VENTE', 'create')}
              canPay={canPerformAction(currentProfile, 'BON_VENTE', 'pay')}
              canExport={canPerformAction(currentProfile, 'BON_VENTE', 'export')}
              lang={lang}
              onNewVoucher={() => setActiveModal({ type: 'SALES_VOUCHER' })}
              onMarkAsPaid={handleMarkSalesVoucherPaid}
              onRecordPayment={(v) => setActiveSalesVoucherForPayment(v)}
              onOpenCustomerStatement={(customerKey) =>
                setStatementView({ type: 'SALES_CUSTOMER', customerKey })
              }
              onPrintA4={(v) =>
                setActiveModal({
                  type: 'PRINT',
                  docType: 'BON_VENTE',
                  data: buildSalesCustomerStatementLine(v, salesVoucherPayments, {
                    legacyPayeFallback: salesVoucherPaymentsTableMissing,
                  }).voucher,
                  format: 'A4',
                })
              }
              onPrintTicket={(v) =>
                setActiveModal({
                  type: 'PRINT',
                  docType: 'BON_VENTE',
                  data: buildSalesCustomerStatementLine(v, salesVoucherPayments, {
                    legacyPayeFallback: salesVoucherPaymentsTableMissing,
                  }).voucher,
                  format: 'RP80',
                })
              }
              onExportExcel={() =>
                exportSalesVouchersToExcel(
                  salesVouchers,
                  appSettings.company_name,
                  salesVoucherPayments,
                  salesVoucherPaymentsTableMissing
                )
              }
            />
          )}

          {/* 4. VENTE GRIGNONS */}
          {activeModule === 'GRIGNONS' && canAccessModule(currentProfile, 'GRIGNONS') && (
            <GrignonsSalesList
              sales={grignonSales}
              canCreate={canPerformAction(currentProfile, 'GRIGNONS', 'create')}
              canPay={canPerformAction(currentProfile, 'GRIGNONS', 'pay')}
              canExport={canPerformAction(currentProfile, 'GRIGNONS', 'export')}
              lang={lang}
              onNewSale={() => setActiveModal({ type: 'GRIGNON_SALE' })}
              onTogglePaymentStatus={handleToggleGrignonPayment}
              onPrintSale={(s) =>
                setActiveModal({ type: 'PRINT', docType: 'GRIGNON_SALE', data: s, format: 'A4' })
              }
              onPrintSaleRP80={(s) =>
                setActiveModal({ type: 'PRINT', docType: 'GRIGNON_SALE', data: s, format: 'RP80' })
              }
              onExportExcel={() => exportGrignonsToExcel(grignonSales, appSettings.company_name)}
            />
          )}

          {/* 5. ACHATS ET FOURNISSEURS */}
          {activeModule === 'PURCHASES' && canAccessModule(currentProfile, 'PURCHASES') && (
            <PurchasesList
              purchases={purchases}
              purchasePayments={purchasePayments}
              legacyPayeFallback={purchasePaymentsTableMissing}
              canCreate={canPerformAction(currentProfile, 'PURCHASES', 'create')}
              canPay={canPerformAction(currentProfile, 'PURCHASES', 'pay')}
              canExport={canPerformAction(currentProfile, 'PURCHASES', 'export')}
              lang={lang}
              onNewPurchase={() => setActiveModal({ type: 'PURCHASE' })}
              onRecordPayment={(p) => setActivePurchaseForPayment(p)}
              onOpenSupplierStatement={(supplierKey) =>
                setStatementView({ type: 'SUPPLIER', supplierKey })
              }
              onTogglePaymentStatus={handleTogglePurchasePayment}
              onPrintPurchase={(p) =>
                setActiveModal({ type: 'PRINT', docType: 'PURCHASE_RECEIPT', data: p, format: 'A4' })
              }
              onPrintPurchaseRP80={(p) =>
                setActiveModal({ type: 'PRINT', docType: 'PURCHASE_RECEIPT', data: p, format: 'RP80' })
              }
              onExportExcel={() => exportPurchasesToExcel(purchases, appSettings.company_name)}
            />
          )}

          {/* 6. GESTION DE STOCK */}
          {activeModule === 'CUVES' && canAccessModule(currentProfile, 'CUVES') && (
            <div className="w-full">
              <GestionDeStockOriginal
                currentProfile={currentProfile}
                appSettings={appSettings}
                lang={lang}
                onLogout={handleLogout}
                onDataMutated={() => refreshAllData(true)}
                onExportFullErpJSON={() =>
                  JSON.stringify(
                    {
                      exportedAt: new Date().toISOString(),
                      app: 'Oliverpa / Huilerie Jemai ERP',
                      huilerie_id: currentProfile?.huilerie_id || appSettings.huilerie_id || 'huilerie-default',
                      appSettings,
                      tanks,
                      parties,
                      operations,
                      tankMovements: movements,
                      receptions,
                      receptionPayments,
                      productionBatches,
                      malaxeurAssignments,
                      grignonSales,
                      salesVouchers,
                      salesVoucherPayments,
                      purchases,
                      purchasePayments,
                      expenses,
                      employees,
                      salaryAdvances,
                      salaryPayments,
                      auditLogs,
                    },
                    null,
                    2
                  )
                }
              />
            </div>
          )}

          {/* 7. CAISSE & FINANCE */}
          {activeModule === 'FINANCES' && canAccessModule(currentProfile, 'FINANCES') && (
            <FinancesManager
              receptions={receptions}
              receptionPayments={receptionPayments}
              productionBatches={productionBatches}
              grignonSales={grignonSales}
              salesVouchers={salesVouchers}
              salesVoucherPayments={salesVoucherPayments}
              legacySalesPayeFallback={salesVoucherPaymentsTableMissing}
              purchases={purchases}
              purchasePayments={purchasePayments}
              legacyPayeFallback={purchasePaymentsTableMissing}
              expenses={expenses}
              salaryAdvances={salaryAdvances}
              salaryPayments={salaryPayments}
              canCreate={canPerformAction(currentProfile, 'FINANCES', 'create')}
              canExport={canPerformAction(currentProfile, 'FINANCES', 'export')}
              currentOperator={currentProfile.display_name}
              lang={lang}
              onAddExpense={handleAddExpense}
              onExportExcel={() => {
                const receptionsPaid =
                  receptionPayments.length > 0
                    ? receptionPayments.reduce((acc, p) => acc + Number(p.amount_tnd || 0), 0)
                    : receptions.reduce((acc, r) => acc + Number(r.paid_amount_tnd || 0), 0);
                const grignonsRev = grignonSales
                  .filter((s) => s.payment_status === 'PAYE')
                  .reduce((acc, s) => acc + Number(s.total_price_tnd || 0), 0);
                const bonVentePaid = salesVouchers.reduce(
                  (acc, v) =>
                    acc +
                    buildSalesCustomerStatementLine(v, salesVoucherPayments, {
                      legacyPayeFallback: salesVoucherPaymentsTableMissing,
                    }).paidAmountTnd,
                  0
                );
                const purchasesTotal = purchases.reduce(
                  (acc, p) =>
                    acc +
                    buildSupplierStatementLine(p, purchasePayments, {
                      legacyPayeFallback: purchasePaymentsTableMissing,
                    }).paidAmountTnd,
                  0
                );
                exportFinancesToExcel(
                  receptionsPaid,
                  grignonsRev,
                  purchasesTotal,
                  expenses,
                  appSettings.company_name,
                  salaryAdvances,
                  salaryPayments,
                  bonVentePaid
                );
              }}
            />
          )}

          {/* 7. HISTORIQUE CLIENTS */}
          {activeModule === 'CUSTOMER_HISTORY' &&
            canAccessModule(currentProfile, 'CUSTOMER_HISTORY') && (
              <CustomerProductionLedger
                parties={parties}
                batches={productionBatches}
                tanks={tankDetails}
                canTransferToTank={canPerformAction(currentProfile, 'CUSTOMER_HISTORY', 'edit')}
                canExport={canPerformAction(currentProfile, 'CUSTOMER_HISTORY', 'export')}
                lang={lang}
                onPrintStatement={(summary) =>
                  setActiveModal({
                    type: 'PRINT',
                    docType: 'CLIENT_STATEMENT',
                    data: summary,
                    format: 'A4',
                  })
                }
                onOpenCustomerAccountStatement={(partyId) =>
                  setStatementView({ type: 'CUSTOMER', partyId })
                }
                onDepositInTank={handleDepositCustomerOilInTank}
                onExportExcel={() => exportProductionToExcel(productionBatches, appSettings.company_name)}
              />
            )}

          {/* 8. REPERTOIRES CLIENTS */}
          {activeModule === 'CLIENTS' && canAccessModule(currentProfile, 'CLIENTS') && (
            <ClientsList
              clients={clientStockSummaries}
              canCreate={canPerformAction(currentProfile, 'CLIENTS', 'create')}
              canEdit={canPerformAction(currentProfile, 'CLIENTS', 'edit')}
              canExport={canPerformAction(currentProfile, 'CLIENTS', 'export')}
              lang={lang}
              onNewClient={handleAddNewClient}
              onUpdateClient={handleUpdateClient}
              onToggleActive={handleToggleClientActive}
              onPrintClientStatement={(clientSummary) => {
                setActiveModal({
                  type: 'PRINT',
                  docType: 'CLIENT_STATEMENT',
                  format: 'A4',
                  data: {
                    party_name: clientSummary.party.name,
                    party_code: clientSummary.party.code,
                    total_olives_kg: 0,
                    total_oil_litres: clientSummary.total_quantity,
                    average_yield_percent: 0,
                  },
                });
              }}
              onOpenAccountStatement={(partyId) =>
                setStatementView({ type: 'CUSTOMER', partyId })
              }
              onExportExcel={() => exportClientsToExcel(clientStockSummaries, appSettings.company_name)}
            />
          )}

          {/* 9. GESTION DU PERSONNEL */}
          {activeModule === 'PERSONNEL' && canAccessModule(currentProfile, 'PERSONNEL') && (
            <PersonnelManager
              employees={employees}
              salaryAdvances={salaryAdvances}
              salaryPayments={salaryPayments}
              canCreate={canPerformAction(currentProfile, 'PERSONNEL', 'create')}
              canEdit={canPerformAction(currentProfile, 'PERSONNEL', 'edit')}
              canPay={canPerformAction(currentProfile, 'PERSONNEL', 'pay')}
              canExport={canPerformAction(currentProfile, 'PERSONNEL', 'export')}
              lang={lang}
              onCreateEmployee={handleCreateEmployee}
              onUpdateEmployee={handleUpdateEmployee}
              onRecordAdvance={handleRecordAdvance}
              onRecordSettlement={handleRecordSettlement}
              onPrintAdvance={(adv) =>
                setActiveModal({ type: 'PRINT', docType: 'SALARY_ADVANCE', data: adv, format: 'A4' })
              }
              onPrintAdvanceRP80={(adv) =>
                setActiveModal({ type: 'PRINT', docType: 'SALARY_ADVANCE', data: adv, format: 'RP80' })
              }
              onPrintSettlement={(pay) =>
                setActiveModal({
                  type: 'PRINT',
                  docType: 'SALARY_SETTLEMENT',
                  data: pay,
                  format: 'A4',
                })
              }
              onExportExcel={() =>
                exportPersonnelToExcel(
                  employees,
                  salaryAdvances,
                  salaryPayments,
                  appSettings.company_name
                )
              }
            />
          )}

          {/* 10. PARAMETRES */}
          {activeModule === 'SETTINGS' && canAccessModule(currentProfile, 'SETTINGS') && (
            <SettingsView
              settings={appSettings}
              currentProfile={currentProfile}
              isOnline={isOnline}
              auditLogs={auditLogs}
              lang={lang}
              onSaveSettings={(updated) => {
                setAppSettings(updated);
                refreshAllData(true);
              }}
              onSyncSupabase={() => refreshAllData(false)}
            />
          )}
          </ErpErrorBoundary>
        </main>
      </div>

      {/* GLOBAL MODALS */}
      {activeModal?.type === 'OLIVE_RECEPTION' && (
        <OliveReceptionModal
          parties={parties}
          defaultMillingFeePerKg={appSettings.default_milling_fee_per_kg}
          lang={lang}
          onClose={() => setActiveModal(null)}
          onCreateParty={handleQuickCreatePartyForModal}
          onSubmit={handleSaveOliveReception}
        />
      )}

      {activeModal?.type === 'MALAXAGE' && (
        <MalaxageModal
          reception={activeModal.reception}
          activeAssignments={malaxeurAssignments}
          lang={lang}
          onClose={() => setActiveModal(null)}
          onAssignMalaxeur={handleAssignMalaxeur}
        />
      )}

      {activeModal?.type === 'PRODUCTION_ENTRY' && (
        <ProductionEntryModal
          reception={activeModal.reception}
          existingBatch={activeModal.batch}
          malaxeurNumber={activeModal.malaxeurNumber}
          currentOperator={currentProfile.display_name}
          lang={lang}
          onClose={() => setActiveModal(null)}
          onSubmit={handleSaveProductionBatch}
          onUpdateBatchOil={handleUpdateProductionBatchOil}
        />
      )}

      {activeModal?.type === 'SALES_VOUCHER' && (
        <SaleVoucherModal
          operator={currentProfile.display_name}
          lang={lang}
          onClose={() => setActiveModal(null)}
          onSave={handleSaveSalesVoucher}
        />
      )}

      {activeModal?.type === 'GRIGNON_SALE' && (
        <GrignonSaleModal
          currentOperator={currentProfile.display_name}
          lang={lang}
          onClose={() => setActiveModal(null)}
          onSubmit={handleSaveGrignonSale}
        />
      )}

      {activeModal?.type === 'PURCHASE' && (
        <PurchaseModal
          tanks={tankDetails}
          currentOperator={currentProfile.display_name}
          lang={lang}
          onClose={() => setActiveModal(null)}
          onSubmit={handleSavePurchase}
        />
      )}

      {statementView?.type === 'CUSTOMER' && (
        <CustomerAccountStatement
          parties={parties}
          receptions={receptions}
          receptionPayments={receptionPayments}
          settings={appSettings}
          initialPartyId={statementView.partyId}
          canPay={canPerformAction(currentProfile, 'RECEPTIONS', 'pay')}
          canExport={
            canPerformAction(currentProfile, 'CLIENTS', 'export') ||
            canPerformAction(currentProfile, 'CUSTOMER_HISTORY', 'export')
          }
          lang={lang}
          onClose={() => setStatementView(null)}
          onOpenPaymentModal={(rec) => setActiveReceptionForPayment(rec)}
          onPrintStatement={(statement) =>
            setActiveModal({
              type: 'PRINT',
              docType: 'CUSTOMER_FINANCIAL_STATEMENT',
              format: 'A4',
              data: statement,
            })
          }
        />
      )}

      {statementView?.type === 'SUPPLIER' && (
        <SupplierAccountStatement
          purchases={purchases}
          purchasePayments={purchasePayments}
          legacyPayeFallback={purchasePaymentsTableMissing}
          settings={appSettings}
          initialSupplierKey={statementView.supplierKey}
          canPay={canPerformAction(currentProfile, 'PURCHASES', 'pay')}
          canExport={canPerformAction(currentProfile, 'PURCHASES', 'export')}
          lang={lang}
          onClose={() => setStatementView(null)}
          onOpenPurchasePaymentModal={(purchase) => setActivePurchaseForPayment(purchase)}
          onPrintPurchase={(purchase) =>
            setActiveModal({
              type: 'PRINT',
              docType: 'PURCHASE_RECEIPT',
              format: 'A4',
              data: purchase,
            })
          }
          onPrintStatement={(statement) =>
            setActiveModal({
              type: 'PRINT',
              docType: 'SUPPLIER_STATEMENT',
              format: 'A4',
              data: statement,
            })
          }
        />
      )}

      {statementView?.type === 'SALES_CUSTOMER' && (
        <SalesCustomerAccountStatement
          vouchers={salesVouchers}
          voucherPayments={salesVoucherPayments}
          legacyPayeFallback={salesVoucherPaymentsTableMissing}
          settings={appSettings}
          initialCustomerKey={statementView.customerKey}
          canPay={canPerformAction(currentProfile, 'BON_VENTE', 'pay')}
          canExport={canPerformAction(currentProfile, 'BON_VENTE', 'export')}
          lang={lang}
          onClose={() => setStatementView(null)}
          onOpenPaymentModal={(voucher) => setActiveSalesVoucherForPayment(voucher)}
          onPrintVoucherA4={(voucher) =>
            setActiveModal({
              type: 'PRINT',
              docType: 'BON_VENTE',
              format: 'A4',
              data: buildSalesCustomerStatementLine(voucher, salesVoucherPayments, {
                legacyPayeFallback: salesVoucherPaymentsTableMissing,
              }).voucher,
            })
          }
          onPrintVoucherTicket={(voucher) =>
            setActiveModal({
              type: 'PRINT',
              docType: 'BON_VENTE',
              format: 'RP80',
              data: buildSalesCustomerStatementLine(voucher, salesVoucherPayments, {
                legacyPayeFallback: salesVoucherPaymentsTableMissing,
              }).voucher,
            })
          }
          onPrintStatement={(statement) =>
            setActiveModal({
              type: 'PRINT',
              docType: 'SALES_CUSTOMER_STATEMENT',
              format: 'A4',
              data: statement,
            })
          }
        />
      )}

      {activeReceptionForPayment && (
        <ReceptionPaymentModal
          reception={{
            ...activeReceptionForPayment,
            payments:
              activeReceptionForPayment.payments && activeReceptionForPayment.payments.length > 0
                ? activeReceptionForPayment.payments
                : receptionPayments.filter((p) => p.reception_id === activeReceptionForPayment.id),
          }}
          currentOperator={currentProfile.display_name}
          lang={lang}
          onClose={() => setActiveReceptionForPayment(null)}
          onConfirmPayment={async (payment) => {
            await handleConfirmReceptionPayment(payment);
            setActiveReceptionForPayment(null);
          }}
        />
      )}

      {activePurchaseForPayment && (
        <PurchasePaymentModal
          purchase={
            purchases.find((p) => p.id === activePurchaseForPayment.id) || activePurchaseForPayment
          }
          payments={purchasePayments.filter(
            (p) => p.purchase_id === activePurchaseForPayment.id
          )}
          legacyPayeFallback={purchasePaymentsTableMissing}
          canPay={canPerformAction(currentProfile, 'PURCHASES', 'pay')}
          currentOperator={currentProfile.display_name}
          lang={lang}
          onClose={() => setActivePurchaseForPayment(null)}
          onConfirmPayment={async (payment) => {
            await handleRecordPurchasePayment(payment);
            setActivePurchaseForPayment(null);
          }}
        />
      )}

      {activeSalesVoucherForPayment && (
        <SalesVoucherPaymentModal
          voucher={
            salesVouchers.find((v) => v.id === activeSalesVoucherForPayment.id) ||
            activeSalesVoucherForPayment
          }
          payments={salesVoucherPayments.filter(
            (p) => p.voucher_id === activeSalesVoucherForPayment.id
          )}
          legacyPayeFallback={salesVoucherPaymentsTableMissing}
          canPay={canPerformAction(currentProfile, 'BON_VENTE', 'pay')}
          currentOperator={currentProfile.display_name}
          lang={lang}
          onClose={() => setActiveSalesVoucherForPayment(null)}
          onConfirmPayment={async (payment) => {
            await handleRecordSalesVoucherPayment(payment);
            setActiveSalesVoucherForPayment(null);
          }}
        />
      )}

      {activeModal?.type === 'PRINT' && (
        <PrintDocument
          docType={activeModal.docType}
          settings={appSettings}
          data={activeModal.data}
          initialFormat={activeModal.format || 'A4'}
          lang={lang}
          onClose={() => setActiveModal(null)}
        />
      )}
    </div>
  );
}
