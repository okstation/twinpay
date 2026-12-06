import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { z } from "zod";
import { simulationAccessSchema, type SavedSimulation } from "./simulation-access";

const storageKey = "twinpay-payment-simulations";
const savedSchema = simulationAccessSchema.extend({ name: z.string(), code: z.string() });
const storageSchema = z.object({ simulations: z.array(savedSchema).max(100), activeId: z.string().nullable() });
type SimulationContextValue = { active: SavedSimulation | null; simulations: SavedSimulation[]; select: (id: string | null) => void; remember: (simulation: SavedSimulation) => void; ready: boolean };
const Context = createContext<SimulationContextValue>({ active: null, simulations: [], select: () => {}, remember: () => {}, ready: false });

export function SimulationProvider({ children }: { children: ReactNode }) {
  const [simulations, setSimulations] = useState<SavedSimulation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      const parsed = storageSchema.safeParse(JSON.parse(localStorage.getItem(storageKey) ?? "null"));
      if (parsed.success) { setSimulations(parsed.data.simulations); setActiveId(parsed.data.activeId); }
    } catch { /* Unavailable storage does not block the default demo. */ }
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(storageKey, JSON.stringify({ simulations, activeId })); } catch { /* Session remains usable without persistence. */ }
  }, [simulations, activeId, ready]);
  const active = simulations.find(simulation => simulation.id === activeId) ?? null;
  return <Context.Provider value={{ active, simulations, ready, select: setActiveId, remember: simulation => {
    setSimulations(previous => [simulation, ...previous.filter(item => item.id !== simulation.id)].slice(0, 100)); setActiveId(simulation.id);
  } }}>{children}</Context.Provider>;
}
export function useSimulation() { return useContext(Context); }