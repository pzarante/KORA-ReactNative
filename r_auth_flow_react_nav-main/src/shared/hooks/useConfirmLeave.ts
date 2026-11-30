import type { NavigationProp, ParamListBase } from "@react-navigation/native";
import { useEffect, useRef, useState } from "react";

/**
 * While `active`, the back button, Android back and swipe ask first instead of leaving.
 * Render a ConfirmModal with `visible={exitPending}` wired to `confirmExit` / `cancelExit`,
 * and call `allowLeave()` before navigating away on purpose (e.g. after saving).
 */
export function useConfirmLeave(navigation: NavigationProp<ParamListBase>, active: boolean) {
  const [pending, setPending] = useState<any>(null);
  const leaving = useRef(false);

  useEffect(
    () =>
      // [FLUJO] Intercepta la salida de la pantalla para pedir confirmación
      navigation.addListener("beforeRemove", (e: any) => {
        if (!active || leaving.current) return;
        e.preventDefault();
        setPending(e.data.action);
      }),
    [navigation, active],
  );

  return {
    exitPending: !!pending,
    allowLeave: () => {
      leaving.current = true;
    },
    confirmExit: () => {
      // Se marca antes del dispatch para que beforeRemove no vuelva a interceptar esta misma acción.
      leaving.current = true;
      // [FLUJO] Ejecuta la navegación que se había retenido
      navigation.dispatch(pending);
    },
    cancelExit: () => setPending(null),
  };
}
