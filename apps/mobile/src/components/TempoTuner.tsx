import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { feelTuning, TEMPO_MAX, TEMPO_MIN } from "../game/feel";

const STEP = 0.1;

/**
 * DEV-ONLY pacing tuner (decision 0010): slows down / speeds up every
 * tomato flight and the bot's cadence live, so the founder can find the
 * right tempo on device. Applies to tomatoes thrown after the change.
 * Not rendered in release builds.
 */
export function TempoTuner() {
  const [tempo, setTempo] = useState(feelTuning.tempo);
  if (!__DEV__) return null;

  const set = (v: number) => {
    const next = Math.round(Math.min(TEMPO_MAX, Math.max(TEMPO_MIN, v)) * 10) / 10;
    feelTuning.tempo = next;
    setTempo(next);
  };

  return (
    <View style={styles.box}>
      <Pressable onPress={() => set(tempo - STEP)} hitSlop={8} style={styles.btn}>
        <Text style={styles.btnText}>🐇</Text>
      </Pressable>
      <Text style={styles.value}>tempo ×{tempo.toFixed(1)}</Text>
      <Pressable onPress={() => set(tempo + STEP)} hitSlop={8} style={styles.btn}>
        <Text style={styles.btnText}>🐢</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    position: "absolute",
    top: 128,
    right: 12,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.55)",
    borderRadius: 18,
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  btn: { paddingHorizontal: 8, paddingVertical: 4 },
  btnText: { fontSize: 20 },
  value: { color: "#ffffff", fontSize: 13, fontWeight: "700", minWidth: 74, textAlign: "center" },
});
