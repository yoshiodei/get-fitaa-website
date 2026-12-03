"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { subscribeToMyAddresses, type Address } from "./addresses";

/**
 * The signed-in person's saved addresses, live.
 *   const { addresses, loading, error } = useMyAddresses();
 */
export function useMyAddresses() {
  const { user } = useAuth();
  const [state, setState] = useState<{ addresses: Address[]; loading: boolean; error: string }>({ addresses: [], loading: true, error: "" });

  useEffect(() => {
    if (!user) {
      setState({ addresses: [], loading: false, error: "" });
      return;
    }
    return subscribeToMyAddresses(
      (addresses) => setState({ addresses, loading: false, error: "" }),
      () => setState({ addresses: [], loading: false, error: "We could not load your addresses." }),
    );
  }, [user]);

  return state;
}