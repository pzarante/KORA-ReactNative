import React from "react";
import { StyleSheet, View } from "react-native";

import AccountPrompt from "../components/AccountPrompt";
import BrandLogo from "@/src/shared/ui/BrandLogo";
import ScreenSurface from "@/src/shared/ui/ScreenSurface";
import type { RootScreenProps } from "@/src/navigation/types";

// Shown when a guest tries something that needs an account (crear o postularse a un proyecto).
export default function AccountRequiredScreen({ navigation }: RootScreenProps<"AccountRequired">) {
  return (
    <ScreenSurface scroll>
      <View style={styles.brand} testID="account-required-screen">
        <BrandLogo />
      </View>
      {/* [FLUJO] Pide cuenta: ir a registro o volver */}
      <AccountPrompt
        title="Crea una cuenta para unirte"
        text="Para participar en esta iniciativa, necesitas tener una cuenta en KORA. Así, podrás completar tu perfil, ser parte de la comunidad y colaborar en proyectos."
        primaryLabel="Registrarse  →"
        onPrimary={() => navigation.navigate("Signup")}
        secondaryLabel="Volver"
        onSecondary={() => navigation.goBack()}
      />
    </ScreenSurface>
  );
}

const styles = StyleSheet.create({
  brand: { alignItems: "center", paddingTop: 50 },
});
