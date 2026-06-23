import type { ForwardRefExoticComponent, PropsWithoutRef, RefAttributes } from "react";

export type FwdRef<P, T> = ForwardRefExoticComponent<
  PropsWithoutRef<P> & RefAttributes<T>
>;

export interface UserData {
  ecctrl?: {
    excludeRay?: boolean;
    excludeCharacterRay?: boolean;
    excludeVehicleRay?: boolean;
  };
}
