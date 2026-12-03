"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { subscribeToAllBookings, subscribeToMyBookings, type BookingRecord } from "./bookings";

type State = { bookings: BookingRecord[]; loading: boolean; error: string };

/**
 * The signed-in customer's bookings. Updates by itself when an admin accepts, declines or marks one as paid.
 *   const { bookings, loading, error } = useMyBookings();
 */
export function useMyBookings(): State {
  const { user } = useAuth();
  const [state, setState] = useState<State>({ bookings: [], loading: true, error: "" });

  useEffect(() => {
    if (!user) {
      setState({ bookings: [], loading: false, error: "" });
      return;
    }
    setState((s) => ({ ...s, loading: true }));
    return subscribeToMyBookings(
      (bookings) => setState({ bookings, loading: false, error: "" }),
      (e) => {
        console.error("Could not load bookings:", e);
        const denied = (e as { code?: string }).code === "permission-denied";
        setState({
          bookings: [],
          loading: false,
          error: denied
            ? "We could not load your bookings (permission denied). Make sure the latest Firestore rules are published."
            : "We could not load your bookings. Please refresh the page.",
        });
      },
    );
  }, [user]);

  return state;
}

/** Admin pages: every booking, live. Only works for users whose role is "admin". */
export function useAllBookings(): State {
  const { user } = useAuth();
  const [state, setState] = useState<State>({ bookings: [], loading: true, error: "" });

  useEffect(() => {
    if (!user) {
      setState({ bookings: [], loading: false, error: "" });
      return;
    }
    return subscribeToAllBookings(
      (bookings) => setState({ bookings, loading: false, error: "" }),
      () => setState({ bookings: [], loading: false, error: "We could not load the bookings." }),
    );
  }, [user]);

  return state;
}