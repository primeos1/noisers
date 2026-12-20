// The club crest: the shirt colour with the club's three letters, drawn with
// plain views instead of the web's CSS gradients and SVG (there are no kit
// images in the app, and the badge is built from the club's colours).
//
// Ported from frontend/src/league/ClubBadge.tsx.

import { StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Txt } from "../../components/ui";
import { fonts } from "../../theme";
import { clubById } from "./clubs";
import type { ClubId } from "./types";

/**
 * A round crest: the shirt colour with the club's three letters, a ring in
 * the trim colour, and stripes for the striped kits.
 */
export function ClubBadge({ id, size = 32, showText = true }: { id: ClubId; size?: number; showText?: boolean }) {
  const club = clubById.get(id);
  if (!club) return null;
  const { primary, secondary, stripe, on } = club.colours;
  const radius = Math.max(4, size / 6);
  const textColour = stripe ? "#ffffff" : on;

  return (
    <View
      style={[styles.badge, { width: size, height: size, borderRadius: radius, backgroundColor: primary, borderColor: secondary, borderWidth: Math.max(2, size / 14) }]}
      accessibilityLabel={`${club.name} crest`}
    >
      {stripe ? (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          {[0.25, 0.5, 0.75].map((at) => (
            <View key={at} style={[styles.stripe, { left: `${at * 100}%`, width: size / 6, backgroundColor: stripe }]} />
          ))}
        </View>
      ) : (
        <LinearGradient
          colors={[`${primary}`, `${primary}`, `${secondary}22`]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      )}
      {showText && size >= 22 ? (
        <Txt style={[styles.letters, { color: textColour, fontSize: size * 0.32 }]} allowFontScaling={false}>
          {club.short}
        </Txt>
      ) : null}
    </View>
  );
}

/**
 * The club shirt, drawn in its colours: a rounded body in the shirt colour,
 * the stripes across it and the collar in the trim colour.
 */
export function Shirt({ id, size = 64 }: { id: ClubId; size?: number }) {
  const club = clubById.get(id);
  if (!club) return null;
  const { primary, secondary, stripe } = club.colours;
  const width = size;
  const height = size * 1.05;

  return (
    <View style={{ width, height }} accessibilityLabel={`${club.name} shirt, ${club.kit.toLowerCase()}`}>
      <View style={[styles.shirtBody, { width, height, backgroundColor: primary }]}>
        {stripe ? (
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            {[0.25, 0.5, 0.75].map((at) => (
              <View key={at} style={[styles.shirtStripe, { left: `${at * 100}%`, width: width / 7, backgroundColor: stripe }]} />
            ))}
          </View>
        ) : null}
        {/* The collar, in the trim colour. */}
        <View style={[styles.collar, { backgroundColor: secondary, width: width * 0.42, height: width * 0.13, borderRadius: width * 0.2 }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignItems: "center", justifyContent: "center", overflow: "hidden" },
  stripe: { position: "absolute", top: 0, bottom: 0 },
  letters: { fontFamily: fonts.display, textAlign: "center" },
  shirtBody: { borderRadius: 10, overflow: "hidden", alignItems: "center" },
  shirtStripe: { position: "absolute", top: 0, bottom: 0 },
  collar: { marginTop: 4 },
});
