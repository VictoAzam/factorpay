import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AppSettings,
  DailyEntry,
  ExpenseEntry,
  FuelRecord,
  MaintenanceItem,
  PriceHistoryEntry,
  SavedRoute,
} from '../types/models';
import { getLocalMonthString } from '../domain/date';

interface DeliveryState {
  entries: DailyEntry[];
  priceHistory: PriceHistoryEntry[];
  maintenanceItems: MaintenanceItem[];
  fuelRecords: FuelRecord[];
  expenses: ExpenseEntry[];
  savedRoutes: SavedRoute[];
  vehicleName: string;
  settings: AppSettings;
  addEntry: (entry: Omit<DailyEntry, 'id'>) => void;
  updateEntry: (id: string, partial: Partial<Omit<DailyEntry, 'id'>>) => void;
  deleteEntry: (id: string) => void;
  addPriceRecord: (record: Omit<PriceHistoryEntry, 'id'>) => void;
  updateSettings: (partial: Partial<AppSettings>) => void;
  registerOilChange: (currentOdometer: number) => void;
  addMaintenanceItem: (item: Omit<MaintenanceItem, 'id'>) => void;
  updateMaintenanceItem: (id: string, partial: Partial<Omit<MaintenanceItem, 'id'>>) => void;
  deleteMaintenanceItem: (id: string) => void;
  registerMaintenanceChange: (itemId: string, currentOdometer: number) => void;
  setVehicleName: (vehicleName: string) => void;
  addFuelRecord: (record: Omit<FuelRecord, 'id' | 'pricePerLiter' | 'realAutonomy'>) => void;
  addExpense: (expense: Omit<ExpenseEntry, 'id'>) => void;
  addSavedRoute: (route: Omit<SavedRoute, 'id'>) => void;
  restoreBackup: (backup: Pick<DeliveryState, 'entries' | 'priceHistory' | 'settings' | 'maintenanceItems' | 'fuelRecords' | 'expenses' | 'savedRoutes' | 'vehicleName'>) => void;
}

const defaultSettings: AppSettings = {
  pctGas: 0.11,
  pctManut: 0.07,
  pctDas: 0.19,
  dasMeta: 86.05,
  dasRefMonth: getLocalMonthString(),
  metaKm: 1.5,
  autonomyGas: 40,
  autonomyAlc: 28,
  oilLitersPerChange: 1,
  oilLaborCost: 0,
  oilIntervalKm: 1000,
  initialOdometer: 0,
  lastOilChangeKm: 0,
  dailyGoal: 150,
  overlayVibrate: false,
};

const defaultMaintenanceItems = (settings: AppSettings, history: PriceHistoryEntry[]): MaintenanceItem[] => {
  const latest = history[history.length - 1];
  const oilCost = (latest?.oilPrice ?? 40) * settings.oilLitersPerChange +
    (latest?.filterPrice ?? 30) + settings.oilLaborCost;
  return [
    { id: 'maintenance-oil', name: 'Óleo + Filtro', intervalKm: settings.oilIntervalKm, cost: oilCost, lastChangeKm: settings.lastOilChangeKm },
    { id: 'maintenance-chain', name: 'Kit Relação', intervalKm: 15000, cost: 500, lastChangeKm: settings.initialOdometer },
    { id: 'maintenance-brakes', name: 'Pastilha de Freio', intervalKm: 8000, cost: 200, lastChangeKm: settings.initialOdometer },
    { id: 'maintenance-rear-tire', name: 'Pneu Traseiro', intervalKm: 12000, cost: 350, lastChangeKm: settings.initialOdometer },
  ];
};

const createId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export const useDeliveryStore = create<DeliveryState>()(
  persist(
    (set) => ({
      entries: [
        {
          id: 'seed-1',
          date: '2026-12-09',
          grossValue: 36.75,
          kmDriven: 25,
          meiPaid: false,
        },
      ],
      priceHistory: [
        {
          id: 'price-1',
          date: '2026-12-09',
          gasolinePrice: 6.43,
          ethanolPrice: 4.29,
          oilPrice: 40,
          filterPrice: 30,
          note: 'Valores iniciais da planilha',
        },
      ],
      maintenanceItems: defaultMaintenanceItems(defaultSettings, [
        { id: 'price-1', date: '2026-12-09', oilPrice: 40, filterPrice: 30 },
      ]),
      fuelRecords: [],
      expenses: [],
      savedRoutes: [],
      vehicleName: 'Yamaha Factor 150',
      settings: defaultSettings,
      addEntry: (entry) =>
        set((state) => ({
          entries: [{ ...entry, id: Date.now().toString() }, ...state.entries],
        })),
      updateEntry: (id, partial) =>
        set((state) => ({
          entries: state.entries.map((entry) =>
            entry.id === id ? { ...entry, ...partial } : entry
          ),
        })),
      deleteEntry: (id) =>
        set((state) => ({
          entries: state.entries.filter((e) => e.id !== id),
        })),
      addPriceRecord: (record) =>
        set((state) => ({
          priceHistory: [...state.priceHistory, { ...record, id: Date.now().toString() }],
        })),
      updateSettings: (partial) =>
        set((state) => ({
          settings: { ...state.settings, ...partial },
        })),
      registerOilChange: (currentOdometer) =>
        set((state) => ({
          settings: { ...state.settings, lastOilChangeKm: currentOdometer },
          maintenanceItems: state.maintenanceItems.map((item) =>
            item.id === 'maintenance-oil' ? { ...item, lastChangeKm: currentOdometer } : item
          ),
        })),
      addMaintenanceItem: (item) =>
        set((state) => ({ maintenanceItems: [...state.maintenanceItems, { ...item, id: createId() }] })),
      updateMaintenanceItem: (id, partial) =>
        set((state) => ({
          maintenanceItems: state.maintenanceItems.map((item) => item.id === id ? { ...item, ...partial } : item),
        })),
      deleteMaintenanceItem: (id) =>
        set((state) => ({ maintenanceItems: state.maintenanceItems.filter((item) => item.id !== id) })),
      registerMaintenanceChange: (itemId, currentOdometer) =>
        set((state) => ({
          maintenanceItems: state.maintenanceItems.map((item) =>
            item.id === itemId ? { ...item, lastChangeKm: currentOdometer } : item
          ),
          settings: itemId === 'maintenance-oil'
            ? { ...state.settings, lastOilChangeKm: currentOdometer }
            : state.settings,
        })),
      setVehicleName: (vehicleName) => set({ vehicleName }),
      addFuelRecord: (record) =>
        set((state) => {
          const pricePerLiter = record.liters > 0 ? record.totalPaid / record.liters : 0;
          const fuelRecord: FuelRecord = {
            ...record,
            id: createId(),
            pricePerLiter,
            realAutonomy: record.liters > 0 ? record.tripKm / record.liters : 0,
          };
          const priceRecord: PriceHistoryEntry = {
            id: createId(),
            date: record.date,
            ...(record.fuelType === 'Gasolina'
              ? { gasolinePrice: pricePerLiter }
              : { ethanolPrice: pricePerLiter }),
          };
          return { fuelRecords: [fuelRecord, ...state.fuelRecords], priceHistory: [...state.priceHistory, priceRecord] };
        }),
      addExpense: (expense) => set((state) => ({ expenses: [{ ...expense, id: createId() }, ...state.expenses] })),
      addSavedRoute: (route) => set((state) => ({ savedRoutes: [{ ...route, id: createId() }, ...state.savedRoutes] })),
      restoreBackup: (backup) => set({ ...backup }),
    }),
    {
      name: 'factorpay-storage-v1',
      version: 2,
      storage: createJSONStorage(() => AsyncStorage),
      migrate: (persistedState, version) => {
        const legacy = (persistedState ?? {}) as Partial<DeliveryState>;
        const settings = { ...defaultSettings, ...(legacy.settings ?? {}) };
        const entries = Array.isArray(legacy.entries)
          ? legacy.entries.map((entry) => ({
              id: entry.id,
              date: entry.date,
              grossValue: entry.grossValue,
              kmDriven: entry.kmDriven,
              meiPaid: typeof entry.meiPaid === 'boolean' ? entry.meiPaid : false,
            }))
          : [];

        const priceHistory = Array.isArray(legacy.priceHistory) ? legacy.priceHistory : [];
        return {
          entries,
          priceHistory,
          settings,
          vehicleName: legacy.vehicleName ?? 'Yamaha Factor 150',
          maintenanceItems: Array.isArray(legacy.maintenanceItems)
            ? legacy.maintenanceItems
            : defaultMaintenanceItems(settings, priceHistory),
          fuelRecords: Array.isArray(legacy.fuelRecords) ? legacy.fuelRecords : [],
          expenses: Array.isArray(legacy.expenses) ? legacy.expenses : [],
          savedRoutes: Array.isArray(legacy.savedRoutes) ? legacy.savedRoutes : [],
        } as DeliveryState;
      },
    }
  )
);