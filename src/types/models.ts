export type FuelType = 'Gasolina' | 'Álcool';
export type ExpenseCategory = 'Manutenção' | 'Alimentação' | 'Equipamento' | 'Outros';

export interface MaintenanceItem {
  id: string;
  name: string;
  intervalKm: number;
  cost: number;
  lastChangeKm: number;
}

export interface FuelRecord {
  id: string;
  date: string;
  fuelType: FuelType;
  liters: number;
  totalPaid: number;
  pricePerLiter: number;
  tripKm: number;
  realAutonomy: number;
}

export interface ExpenseEntry {
  id: string;
  date: string;
  category: ExpenseCategory;
  description: string;
  amount: number;
}

export interface SavedRoute {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  grossValue: number;
  kmDriven: number;
}

export interface DailyEntry {
  id: string;
  date: string;       // YYYY-MM-DD
  grossValue: number; // Valor Bruto Ganho (R$)
  kmDriven: number;   // KM Rodados
  meiPaid: boolean;   // MEI Pago? (Sim/Não)
}

export interface PriceHistoryEntry {
  id: string;
  date: string;         // YYYY-MM-DD
  gasolinePrice?: number;
  ethanolPrice?: number;
  oilPrice?: number;
  filterPrice?: number;
  note?: string;
}

export interface AppSettings {
  pctGas: number;             // Padrão: 0.11 (11%)
  pctManut: number;           // Padrão: 0.07 (7%)
  pctDas: number;             // Padrão: 0.19 (19%)
  dasMeta: number;            // Padrão: 86.05
  dasRefMonth: string;        // YYYY-MM (ex: "2026-12")
  metaKm: number;             // Padrão: 1.50 (R$/km mínimo)
  autonomyGas: number;        // Padrão: 40 km/L
  autonomyAlc: number;        // Padrão: 28 km/L
  oilLitersPerChange: number; // Padrão: 1 L
  oilLaborCost: number;       // Padrão: 0 (troca em casa)
  oilIntervalKm: number;      // Padrão: 1000 km
  initialOdometer: number;    // KM inicial
  lastOilChangeKm: number;    // KM da última troca
  dailyGoal: number;
  overlayVibrate: boolean;
}