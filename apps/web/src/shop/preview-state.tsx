import { createContext, useContext, useState, type ReactNode } from "react";
import { orders } from "./platform";
type PreviewOrder = (typeof orders)[number];
type PreviewState = {
  previewOrders: PreviewOrder[];
  addPreviewOrder: (order: PreviewOrder) => void;
};
const PreviewContext = createContext<PreviewState | null>(null);
export function PreviewProvider({ children }: { children: ReactNode }) {
  const [previewOrders, setPreviewOrders] = useState<PreviewOrder[]>([]);
  return (
    <PreviewContext.Provider
      value={{
        previewOrders,
        addPreviewOrder: (order) => setPreviewOrders((current) => [order, ...current]),
      }}
    >
      {children}
    </PreviewContext.Provider>
  );
}
export function usePreviewState() {
  const value = useContext(PreviewContext);
  if (!value) throw new Error("PreviewProvider is required");
  return value;
}
