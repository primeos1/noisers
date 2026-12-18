// Brand tokens — the "floodlit arena" design system.
// Deep inky nights, bright gold trim, ambient glows, glass surfaces,
// razor-sharp borders and motion that feels physical. Shared with every screen
// and component so the whole app reads as one cohesive product.
export const colors = {
  // ---- Depths (background layering) ----
  ink: "#070a14",        // base screen background
  inkDeep: "#03050a",    // under-glow / behind backdrop
  inkRaised: "#0f1626",  // cards that sit one step above ink
  inkCard: "#151e32",    // raised glass surfaces
  inkLine: "#242e44",    // hairline borders

  // ---- Lights (foreground) ----
  paper: "#f2f2ec",      // primary text
  paperDim: "#b9becf",   // secondary text
  mist: "#7a8294",       // tertiary text / icons

  // ---- Brand metal ----
  gold: "#d4a93a",       // foil / primary accent
  goldBright: "#f7e3a1", // bright foil highlights
  goldDim: "#8c6a2c",    // dark gold for small text on gold

  // ---- Semantic ----
  win: "#2f9e8a",        // teal — wins, clean sheets, good
  draw: "#a8841f",       // amber — draws, neutral
  loss: "#c23b6b",       // crimson — losses, cards, fines, errors
  justice: "#d8b56a",    // pale gold — executives / authority
  travel: "#5b9bd5",     // steel blue — saves, assists, movement

  // ---- Ambient glows (animated backdrop / card halos) ----
  glowGold: "rgba(212,169,58,0.45)",
  glowTeal: "rgba(47,158,138,0.35)",
  glowCrimson: "rgba(194,59,107,0.35)",
  glowBlue: "rgba(91,155,213,0.30)",

  // ---- Overlays ----
  inkOverlay: "rgba(10,14,26,0.85)", // scrim over photos
} as const;

/** Translucent surfaces that sit over the floodlit backdrop. */
export const glass = {
  /** Grouped lists and cards. */
  surface: "rgba(20,23,42,0.72)",
  /** Raised elements on top of a surface. */
  raised: "rgba(255,255,255,0.05)",
  /** Hairline edge that catches the light along the top of a surface. */
  edge: "rgba(255,255,255,0.08)",
  edgeBright: "rgba(255,255,255,0.16)",
  pressed: "rgba(255,255,255,0.06)",
} as const;

/** Top-lit sheen laid over glass and cards (LinearGradient colours). */
export const sheen = ["rgba(255,255,255,0.09)", "rgba(255,255,255,0.00)"] as const;

/** Gold foil for awards, "your shirt" and top ratings. */
export const foil = ["#f7e3a1", "#d4a93a", "#8c6a2c", "#e9c86f"] as const;

// Big Shoulders Display for headlines and numerals, Inter for body/UI.
export const fonts = {
  display: "BigShouldersDisplay_700Bold",
  displayHeavy: "BigShouldersDisplay_900Black",
  displaySemi: "BigShouldersDisplay_600SemiBold",
  body: "Inter_400Regular",
  bodyMedium: "Inter_500Medium",
  bodySemi: "Inter_600SemiBold",
  bodyBold: "Inter_700Bold",
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;

export const radius = { sm: 10, md: 18, lg: 28, xl: 40, pill: 999 } as const;

/** Elevation scale — iOS shadow + Android elevation, from subtle to dramatic. */
export const shadow = {
  none: { shadowOpacity: 0, elevation: 0 },
  sm: {
    shadowColor: "#000", shadowOpacity: 0.30, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 4,
  },
  md: {
    shadowColor: "#000", shadowOpacity: 0.40, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 8,
  },
  card: {
    shadowColor: "#000", shadowOpacity: 0.50, shadowRadius: 20, shadowOffset: { width: 0, height: 12 }, elevation: 12,
  },
  lg: {
    shadowColor: "#000", shadowOpacity: 0.55, shadowRadius: 30, shadowOffset: { width: 0, height: 16 }, elevation: 16,
  },
  glow: (color: string) => ({
    shadowColor: color, shadowOpacity: 0.60, shadowRadius: 28, shadowOffset: { width: 0, height: 10 }, elevation: 14,
  }),
} as const;

/** Shared springs so every surface moves alike. */
export const springs = {
  press: { damping: 15, stiffness: 260, mass: 0.6 },
  settle: { damping: 18, stiffness: 140 },
  gentle: { damping: 20, stiffness: 100 },
  bouncy: { damping: 12, stiffness: 300 },
} as const;

/** Motion tokens — shared durations and easings so every animation keeps one rhythm. */
export const motion = {
  fast: 220,
  normal: 350,
  slow: 550,
  spring: { damping: 16, stiffness: 180 },
  pageEnter: { duration: 450, damping: 18, stiffness: 160 },
} as const;
