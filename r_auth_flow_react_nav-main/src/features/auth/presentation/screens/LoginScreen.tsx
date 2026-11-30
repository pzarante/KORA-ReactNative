import React, { useState } from "react";
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import BrandLogo from "@/src/shared/ui/BrandLogo";
import AuthField from "../components/AuthField";
import AuthPrimaryButton from "../components/AuthPrimaryButton";
import ScreenSurface from "@/src/shared/ui/ScreenSurface";
import { useAuth } from "../context/authContext";
import { colors } from "@/src/shared/ui/tokens";
import ErrorCard from "@/src/shared/ui/ErrorCard";

/** Roble answers "Credenciales inválidas" for a wrong password and for an unknown e-mail alike. */
function loginErrorCard(error: string) {
  if (/incorrect|credenciales|invalid|401/i.test(error)) {
    return { title: "Correo o contraseña incorrectos", message: "Verifica que los datos ingresados sean correctos e inténtalo de nuevo." };
  }
  if (/network|fetch|conexi/i.test(error)) {
    return { title: "No se pudo iniciar sesión", message: "Revisa tu conexión a internet e inténtalo de nuevo." };
  }
  return { title: "No se pudo iniciar sesión", message: error.replace(/^Login error:\s*/i, "") };
}

export default function LoginScreen({ navigation }: { navigation: any }) {
  const { login, error, loading } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const handleLogin = async () => {
    if (loading) return;
    if (!email.trim()) {
      setEmailError("Ingresa tu correo");
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setEmailError("Ingresa un correo válido");
      return;
    }
    if (!password) {
      setPasswordError("Ingresa tu contraseña");
      return;
    }
    if (password.length < 6) {
      setPasswordError("La contraseña debe tener mínimo 6 caracteres");
      return;
    }

    setEmailError(null);
    setPasswordError(null);
    // [LLAMADA API] Login vía authContext; si va bien RootNavigator cambia de stack
    await login(email.trim(), password);
  };

  return (
    <ScreenSurface scroll>
        <View testID="login-screen" style={styles.container}>
          <BrandLogo />
          <View style={styles.heading}>
            <Text style={styles.eyebrow}>¡HOLA DE NUEVO!</Text>
            <Text style={styles.title}>Iniciar Sesión</Text>
          </View>

          <View style={styles.form}>
            <Text style={styles.label}>Correo Electrónico</Text>
            <AuthField
              icon="email-outline"
              testID="email-input"
              value={email}
              onChangeText={(value) => {
                setEmail(value);
                setEmailError(null);
              }}
              placeholder="Escribe tu correo"
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              error={emailError ?? undefined}
            />
            <Text style={styles.label}>Contraseña</Text>
            <AuthField
              icon="lock-outline"
              testID="password-input"
              value={password}
              onChangeText={(value) => {
                setPassword(value);
                setPasswordError(null);
              }}
              placeholder="Escribe tu contraseña"
              secureTextEntry
              autoComplete="password"
              error={passwordError ?? undefined}
            />
          </View>

          {error ? (
            <View style={styles.errorCard}>
              <ErrorCard {...loginErrorCard(error)} testID="login-error-card" />
            </View>
          ) : null}

          <TouchableOpacity
            accessibilityRole="link"
            /* [FLUJO] Ir a recuperar contraseña */
            onPress={() => navigation.navigate("ForgotPassword")}
            style={styles.forgot}
          >
            <Text style={styles.link}>¿Olvidaste tu contraseña?</Text>
          </TouchableOpacity>

          <AuthPrimaryButton
            label="Iniciar Sesión"
            onPress={handleLogin}
            testID="login-button"
            disabled={loading}
          />

          <View style={styles.footer}>
            <View style={styles.line} />
            <Text style={styles.footerText}>¿No tienes una cuenta?</Text>
            <TouchableOpacity
              accessibilityRole="link"
              /* [FLUJO] Ir a registro */
              onPress={() => navigation.navigate("Signup")}
              testID="create-account-button"
            >
              <Text style={styles.link}>Regístrate</Text>
            </TouchableOpacity>
            <View style={styles.line} />
          </View>
        </View>
    </ScreenSurface>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingTop: 48 },
  heading: { marginTop: 18, marginBottom: 27 },
  eyebrow: { color: colors.primary, fontSize: 13, fontWeight: "800", letterSpacing: 1.2 },
  title: { color: colors.text, fontSize: 32, fontWeight: "800", marginTop: 5 },
  form: { gap: 8 },
  errorCard: { marginTop: 18 },
  label: { color: colors.text, fontSize: 14, fontWeight: "700", marginTop: 9 },
  forgot: { alignSelf: "flex-end", marginTop: 14, marginBottom: 31 },
  link: { color: colors.primary, fontSize: 13, fontWeight: "800", textDecorationLine: "underline" },
  footer: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 24 },
  line: { height: 1, backgroundColor: colors.border, flex: 1 },
  footerText: { color: colors.muted, fontSize: 13, fontWeight: "600" },
});
