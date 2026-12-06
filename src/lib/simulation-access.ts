import { z } from "zod";

export const simulationAccessSchema = z.object({ id: z.uuid(), token: z.string().regex(/^[a-f0-9]{64}$/) });
export type SimulationAccess = z.infer<typeof simulationAccessSchema>;
export type SavedSimulation = SimulationAccess & { name: string; code: string };