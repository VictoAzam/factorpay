import {
  AppSettings,
  DailyEntry,
  ExpenseEntry,
  FuelType,
  MaintenanceItem,
  PriceHistoryEntry,
  SavedRoute,
} from '../types/models';
import { getLocalDateString } from './date';

export type MaintenanceStatus = 'ok' | 'soon' | 'recommended' | 'overdue';
export type DashboardPeriod = 'today' | 'week' | 'month' | 'all';

export interface MaintenanceStatusRow extends MaintenanceItem {
  estimatedOdometer: number;
  kmSinceChange: number;
  kmRemaining: number;
  progress: number;
  status: MaintenanceStatus;
}

export interface CurrentPrices {
  gasoline: number;
  ethanol: number;
  oil: number;
  filter: number;
  oilChangeCost: number;
  lastUpdate: string | null;
}

export function resolveCurrentPrices(
  history: PriceHistoryEntry[],
  settings: AppSettings
): CurrentPrices {
  let gasoline = 6.43;
  let ethanol = 4.29;
  let oil = 40.0;
  let filter = 30.0;
  let lastUpdate: string | null = null;

  for (const row of history) {
    if (row.date) lastUpdate = row.date;
    if (typeof row.gasolinePrice === 'number' && row.gasolinePrice > 0) gasoline = row.gasolinePrice;
    if (typeof row.ethanolPrice === 'number' && row.ethanolPrice > 0) ethanol = row.ethanolPrice;
    if (typeof row.oilPrice === 'number' && row.oilPrice > 0) oil = row.oilPrice;
    if (typeof row.filterPrice === 'number' && row.filterPrice > 0) filter = row.filterPrice;
  }

  const oilChangeCost = oil * settings.oilLitersPerChange + filter + settings.oilLaborCost;

  return { gasoline, ethanol, oil, filter, oilChangeCost, lastUpdate };
}

export function calculateMaintenanceCostPerKm(items: MaintenanceItem[]): number {
  return items.reduce((sum, item) =>
    sum + (item.intervalKm > 0 ? item.cost / item.intervalKm : 0), 0);
}

export function calculateCostPerKm(
  prices: CurrentPrices,
  settings: AppSettings,
  maintenanceItems: MaintenanceItem[] = []
) {
  const fuelKmGas = prices.gasoline / settings.autonomyGas;
  const fuelKmAlc = prices.ethanol / settings.autonomyAlc;
  const manutKm = maintenanceItems.length > 0
    ? calculateMaintenanceCostPerKm(maintenanceItems)
    : prices.oilChangeCost / settings.oilIntervalKm;

  const totalKmGas = fuelKmGas + manutKm;
  const totalKmAlc = fuelKmAlc + manutKm;

  const cheapestFuel: FuelType = fuelKmAlc < fuelKmGas ? 'Álcool' : 'Gasolina';
  const cheapestFuelCostKm = Math.min(fuelKmGas, fuelKmAlc);
  const ethanolBreakEven = (prices.gasoline * settings.autonomyAlc) / settings.autonomyGas;

  return {
    fuelKmGas,
    fuelKmAlc,
    manutKm,
    totalKmGas,
    totalKmAlc,
    cheapestFuel,
    cheapestFuelCostKm,
    ethanolBreakEven,
  };
}

export function calculateDailyRow(
  entry: DailyEntry,
  settings: AppSettings,
  cheapestFuelCostKm: number
) {
  const sepGas = entry.grossValue * settings.pctGas;
  const sepManut = entry.grossValue * settings.pctManut;
  const sepDas = entry.meiPaid ? 0 : entry.grossValue * settings.pctDas;
  const totalReserve = sepGas + sepManut + sepDas;
  const netProfit = entry.grossValue - totalReserve;
  const estimatedFuelCost = entry.kmDriven * cheapestFuelCostKm;
  const fuelReserveDiff = sepGas - estimatedFuelCost;

  return {
    ...entry,
    sepGas,
    sepManut,
    sepDas,
    totalReserve,
    netProfit,
    estimatedFuelCost,
    fuelReserveDiff,
  };
}

export function calculateDashboardSummary(
  entries: DailyEntry[],
  history: PriceHistoryEntry[],
  settings: AppSettings,
  maintenanceItems: MaintenanceItem[] = [],
  expenses: ExpenseEntry[] = [],
  period: DashboardPeriod = 'all',
  referenceDate = getLocalDateString()
) {
  const prices = resolveCurrentPrices(history, settings);
  const kmCosts = calculateCostPerKm(prices, settings, maintenanceItems);
  const allRows = entries.map((e) => calculateDailyRow(e, settings, kmCosts.cheapestFuelCostKm));
  const periodStart = getPeriodStart(referenceDate, period);
  const rows = allRows.filter((row) => row.date >= periodStart && row.date <= referenceDate);
  const periodExpenses = expenses.filter((expense) => expense.date >= periodStart && expense.date <= referenceDate);
  const nonMaintenanceExpenses = periodExpenses
    .filter((expense) => expense.category !== 'Manutenção')
    .reduce((sum, expense) => sum + expense.amount, 0);
  const maintenanceExpenses = periodExpenses
    .filter((expense) => expense.category === 'Manutenção')
    .reduce((sum, expense) => sum + expense.amount, 0);

  const totalGross = rows.reduce((s, r) => s + r.grossValue, 0);
  const totalGas = rows.reduce((s, r) => s + r.sepGas, 0);
  const totalManut = rows.reduce((s, r) => s + r.sepManut, 0) - maintenanceExpenses;
  const totalDasAllTime = rows.reduce((s, r) => s + r.sepDas, 0);
  const totalReserve = rows.reduce((s, r) => s + r.totalReserve, 0);
  const totalNetProfit = rows.reduce((s, r) => s + r.netProfit, 0) - nonMaintenanceExpenses;
  const totalKm = rows.reduce((s, r) => s + r.kmDriven, 0);
  const totalEstimatedFuel = rows.reduce((s, r) => s + r.estimatedFuelCost, 0);

  const daysCount = rows.length;
  const avgNetProfitPerDay = daysCount > 0 ? totalNetProfit / daysCount : 0;
  const fuelReserveSurplus = totalGas - totalEstimatedFuel;
  const avgGrossPerKm = totalKm > 0 ? totalGross / totalKm : 0;

  const reserveCoversFuel =
    avgGrossPerKm > 0 ? settings.pctGas * avgGrossPerKm >= kmCosts.cheapestFuelCostKm : true;
  const requiredFuelPct = avgGrossPerKm > 0 ? kmCosts.cheapestFuelCostKm / avgGrossPerKm : 0;

  const dasMonthAccumulated = allRows
    .filter((r) => r.date.startsWith(settings.dasRefMonth))
    .reduce((s, r) => s + r.sepDas, 0);

  const dasMissing = Math.max(0, settings.dasMeta - dasMonthAccumulated);
  const dasProgress = settings.dasMeta > 0 ? Math.min(1, dasMonthAccumulated / settings.dasMeta) : 0;
  const dasAchieved = dasMonthAccumulated >= settings.dasMeta;

  const [refYear, refMonth] = settings.dasRefMonth.split('-').map(Number);
  const dueDate = new Date(refYear, refMonth - 1, 21);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const daysUntilDue = Math.ceil((dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  const totalKmAllTime = allRows.reduce((sum, row) => sum + row.kmDriven, 0);
  const estimatedOdometer = settings.initialOdometer + totalKmAllTime;
  const maintenance = calculateMaintenanceStatuses(maintenanceItems, estimatedOdometer);
  const oil = maintenance.find((item) => item.id === 'maintenance-oil') ?? maintenance[0];
  const oilItemCost = oil?.cost ?? prices.oilChangeCost;
  const oilReserveCoversChange = totalManut >= oilItemCost;
  const oilReserveAfterChange = totalManut - oilItemCost;
  const oilStatus = oil?.status ?? 'ok';
  const kmSinceOilChange = oil?.kmSinceChange ?? Math.max(0, estimatedOdometer - settings.lastOilChangeKm);
  const kmRemainingOil = oil?.kmRemaining ?? Math.max(0, settings.oilIntervalKm - kmSinceOilChange);
  const nextOilChangeOdometer = oil ? oil.lastChangeKm + oil.intervalKm : settings.lastOilChangeKm + settings.oilIntervalKm;
  const oilStatusLabel = oil ? maintenanceStatusLabel(oil) : 'EM DIA';

  return {
    prices,
    kmCosts,
    rows,
    totalGross,
    totalGas,
    totalManut,
    totalDasAllTime,
    totalReserve,
    totalNetProfit,
    totalExpenses: periodExpenses.reduce((sum, expense) => sum + expense.amount, 0),
    nonMaintenanceExpenses,
    maintenanceExpenses,
    daysCount,
    avgNetProfitPerDay,
    totalKm,
    totalEstimatedFuel,
    fuelReserveSurplus,
    avgGrossPerKm,
    reserveCoversFuel,
    requiredFuelPct,
    das: {
      accumulated: dasMonthAccumulated,
      missing: dasMissing,
      progress: dasProgress,
      achieved: dasAchieved,
      dueDateStr: `21/${String(refMonth).padStart(2, '0')}/${refYear}`,
      daysUntilDue,
    },
    oil: {
      estimatedOdometer,
      kmSinceOilChange,
      kmRemainingOil,
      nextOilChangeOdometer,
      progress: oil?.progress ?? Math.min(1, kmSinceOilChange / settings.oilIntervalKm),
      status: oilStatus,
      statusLabel: oilStatusLabel,
      reserveCoversChange: oilReserveCoversChange,
      reserveAfterChange: oilReserveAfterChange,
    },
    maintenance,
  };
}

export function calculateMaintenanceStatuses(
  items: MaintenanceItem[],
  estimatedOdometer: number
): MaintenanceStatusRow[] {
  return items.map((item) => {
    const kmSinceChange = Math.max(0, estimatedOdometer - item.lastChangeKm);
    const progress = item.intervalKm > 0 ? kmSinceChange / item.intervalKm : 0;
    const status: MaintenanceStatus = progress >= 1.2
      ? 'overdue'
      : progress >= 1
      ? 'recommended'
      : progress >= 0.8
      ? 'soon'
      : 'ok';
    return {
      ...item,
      estimatedOdometer,
      kmSinceChange,
      kmRemaining: Math.max(0, item.intervalKm - kmSinceChange),
      progress: Math.min(1, progress),
      status,
    };
  });
}

export function maintenanceStatusLabel(item: MaintenanceStatusRow): string {
  switch (item.status) {
    case 'overdue': return `ATRASADA (+${Math.round((item.kmSinceChange / item.intervalKm - 1) * 100)}%)`;
    case 'recommended': return 'TROCA RECOMENDADA';
    case 'soon': return 'ESTÁ CHEGANDO';
    default: return 'EM DIA';
  }
}

export function calculateRouteProfitability(routes: SavedRoute[]) {
  const dayNames = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  const slots = ['Manhã', 'Almoço', 'Tarde', 'Noite'] as const;
  const group = (key: string, label: string) => {
    const matching = routes.filter((route) => key === 'day'
      ? dayNames[new Date(`${route.date}T12:00:00`).getDay()] === label
      : getTimeSlot(route.startTime) === label);
    const km = matching.reduce((sum, route) => sum + route.kmDriven, 0);
    const gross = matching.reduce((sum, route) => sum + route.grossValue, 0);
    return { label, averagePerKm: km > 0 ? gross / km : 0, count: matching.length };
  };
  return {
    days: dayNames.map((day) => group('day', day)).filter((item) => item.count > 0).sort((a, b) => b.averagePerKm - a.averagePerKm),
    timeSlots: slots.map((slot) => group('time', slot)).filter((item) => item.count > 0).sort((a, b) => b.averagePerKm - a.averagePerKm),
  };
}

function getTimeSlot(time: string): 'Manhã' | 'Almoço' | 'Tarde' | 'Noite' {
  const hour = Number(time.slice(0, 2));
  if (hour < 11) return 'Manhã';
  if (hour < 14) return 'Almoço';
  if (hour < 18) return 'Tarde';
  return 'Noite';
}

function getPeriodStart(today: string, period: DashboardPeriod): string {
  const date = new Date(`${today}T12:00:00`);
  if (period === 'all') return '0000-01-01';
  if (period === 'today') return today;
  if (period === 'month') return `${today.slice(0, 7)}-01`;
  const weekday = date.getDay();
  date.setDate(date.getDate() - ((weekday + 6) % 7));
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function evaluateRide(
  rideValue: number,
  kmGo: number,
  kmReturnEmpty: number,
  fuel: FuelType,
  minutes: number | null,
  prices: CurrentPrices,
  settings: AppSettings,
  maintenanceItems: MaintenanceItem[] = []
) {
  const kmCosts = calculateCostPerKm(prices, settings, maintenanceItems);
  const totalKm = kmGo + kmReturnEmpty;
  const payPerKm = totalKm > 0 ? rideValue / totalKm : 0;
  const fuelUnitCost = fuel === 'Álcool' ? kmCosts.fuelKmAlc : kmCosts.fuelKmGas;
  const fuelCost = fuelUnitCost * totalKm;
  const manutCost = kmCosts.manutKm * totalKm;
  const profit = rideValue - fuelCost - manutCost;
  const profitPerKm = totalKm > 0 ? profit / totalKm : 0;
  const minRecommendedValue = totalKm * settings.metaKm;
  const hourlyRate = minutes && minutes > 0 ? rideValue / (minutes / 60) : null;

  let verdict: 'good' | 'average' | 'loss' | 'idle' = 'idle';
  let verdictLabel = 'Informe os dados da corrida';
  if (totalKm > 0) {
    if (payPerKm >= settings.metaKm) {
      verdict = 'good';
      verdictLabel = 'BOA — Acima da sua meta';
    } else if (payPerKm >= kmCosts.cheapestFuelCostKm) {
      verdict = 'average';
      verdictLabel = 'NA MÉDIA — Cobre o custo';
    } else {
      verdict = 'loss';
      verdictLabel = 'PREJUÍZO — Abaixo do custo';
    }
  }

  return {
    totalKm,
    payPerKm,
    fuelCost,
    manutCost,
    profit,
    profitPerKm,
    minRecommendedValue,
    hourlyRate,
    verdict,
    verdictLabel,
  };
}

export const formatBRL = (value: number) =>
  value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });