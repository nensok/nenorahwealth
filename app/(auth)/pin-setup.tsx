import { PinPad } from "@/components/ui/pin-pad";
import { useColors } from "@/hooks/use-colors";
import { useAuthStore } from "@/stores/auth-store";
import { router } from "expo-router";
import { useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function PinSetupScreen() {
  const colors = useColors();
  const setupPin = useAuthStore((s) => s.setupPin);

  const [step, setStep] = useState<"create" | "confirm">("create");
  const [firstPin, setFirstPin] = useState("");
  const [isError, setIsError] = useState(false);

  function handleFirstPin(pin: string) {
    setFirstPin(pin);
    setStep("confirm");
    setIsError(false);
  }

  async function handleConfirmPin(pin: string) {
    if (pin !== firstPin) {
      setIsError(true);
      setTimeout(() => {
        setStep("create");
        setFirstPin("");
        setIsError(false);
      }, 600);
      return;
    }
    await setupPin(pin);
    router.replace("/(tabs)");
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <View style={styles.container}>
        {/* Brand */}
        <View style={styles.brand}>
          <Image
            source={require("@/assets/images/logo.png")}
            style={styles.logo}
            resizeMode="contain"
          />
          <Text style={[styles.brandSub, { color: colors.muted }]}>
            {step === "create" ? "Choose a 4-digit PIN" : "Confirm your PIN"}
          </Text>
        </View>

        {step === "create" ? (
          <PinPad
            title="Create Your PIN"
            subtitle="Choose a 4-digit PIN to secure your app"
            onComplete={handleFirstPin}
          />
        ) : (
          <PinPad
            title="Confirm Your PIN"
            subtitle="Enter the same PIN again"
            onComplete={handleConfirmPin}
            isError={isError}
          />
        )}
        {isError && (
          <Text style={[styles.errorText, { color: colors.negative }]}>
            PINs do not match. Try again.
          </Text>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 32,
    gap: 32,
  },
  brand: { alignItems: "center", gap: 12 },
  logo: { width: 150, height: 150 },
  brandSub: { fontSize: 14 },
  errorText: { textAlign: "center", fontSize: 14, marginTop: -16 },
});
