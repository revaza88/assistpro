import { simulationProvider, type ChatProvider } from "./service";
export type ConsultantAdapter = ChatProvider & {
  readonly id: string;
  readonly version: string;
  readonly mode: "simulation";
  readonly transport: "local";
  readonly externalCostCeilingUsd: 0;
};
export function consultantAdapter(id = "simulation"): ConsultantAdapter {
  if (id !== "simulation") throw Error("MODEL_NOT_APPROVED");
  return {
    ...simulationProvider,
    id: "simulation",
    version: "reviewed-registry-1",
    mode: "simulation",
    transport: "local",
    externalCostCeilingUsd: 0,
  };
}
