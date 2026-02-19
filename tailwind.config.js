/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./electron/renderer/**/*.{js,ts,jsx,tsx}",
    "./electron/renderer/index.html"
  ],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter Variable', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        border: "hsl(var(--border) / <alpha-value>)",
        input: "hsl(var(--input) / <alpha-value>)",
        ring: "hsl(var(--ring) / <alpha-value>)",
        background: "hsl(var(--background) / <alpha-value>)",
        foreground: "hsl(var(--foreground) / <alpha-value>)",
        primary: {
          DEFAULT: "hsl(var(--primary) / <alpha-value>)",
          foreground: "hsl(var(--primary-foreground) / <alpha-value>)",
          end: "hsl(var(--primary-end) / <alpha-value>)",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary) / <alpha-value>)",
          foreground: "hsl(var(--secondary-foreground) / <alpha-value>)",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive) / <alpha-value>)",
          foreground: "hsl(var(--destructive-foreground) / <alpha-value>)",
        },
        muted: {
          DEFAULT: "hsl(var(--muted) / <alpha-value>)",
          foreground: "hsl(var(--muted-foreground) / <alpha-value>)",
        },
        accent: {
          DEFAULT: "hsl(var(--accent) / <alpha-value>)",
          foreground: "hsl(var(--accent-foreground) / <alpha-value>)",
        },
        card: {
          DEFAULT: "hsl(var(--card) / <alpha-value>)",
          foreground: "hsl(var(--card-foreground) / <alpha-value>)",
        },
        "status-success": "hsl(var(--status-success) / <alpha-value>)",
        "status-warning": "hsl(var(--status-warning) / <alpha-value>)",
        "status-info": "hsl(var(--status-info) / <alpha-value>)",
        "status-error": "hsl(var(--status-error) / <alpha-value>)",
        "status-pending": "hsl(var(--status-pending) / <alpha-value>)",
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      boxShadow: {
        xs: "var(--shadow-xs)",
        sm: "var(--shadow-sm)",
        md: "var(--shadow-md)",
        lg: "var(--shadow-lg)",
        glow: "var(--shadow-glow)",
        "glow-sm": "var(--shadow-glow-sm)",
      },
      keyframes: {
        "slide-in": {
          from: { opacity: "0", transform: "translateX(-8px)" },
          to: { opacity: "1", transform: "translateX(0)" },
        },
        "fade-up": {
          from: { opacity: "0", transform: "translateY(4px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "scale-in": {
          from: { opacity: "0", transform: "scale(0.95)" },
          to: { opacity: "1", transform: "scale(1)" },
        },
        // Drill: horizontal slide (Finder-like spatial continuity)
        "drill-enter-forward": {
          from: { opacity: "0", transform: "translateX(24px)" },
          to: { opacity: "1", transform: "translateX(0)" },
        },
        "drill-enter-backward": {
          from: { opacity: "0", transform: "translateX(-24px)" },
          to: { opacity: "1", transform: "translateX(0)" },
        },
        "drill-exit-forward": {
          from: { opacity: "1", transform: "translateX(0)" },
          to: { opacity: "0", transform: "translateX(-24px)" },
        },
        "drill-exit-backward": {
          from: { opacity: "1", transform: "translateX(0)" },
          to: { opacity: "0", transform: "translateX(24px)" },
        },
        // Miller Col2: subtle fade for selection changes
        "miller-col2-enter": {
          from: { opacity: "0", transform: "translateY(6px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "slide-in": "slide-in 200ms ease-out",
        "fade-up": "fade-up 200ms ease-out",
        "scale-in": "scale-in 150ms ease-out",
        "confetti-fall": "confetti-fall 1.5s ease-out forwards",
        "drill-enter-forward": "drill-enter-forward 220ms ease-out",
        "drill-enter-backward": "drill-enter-backward 220ms ease-out",
        "drill-exit-forward": "drill-exit-forward 220ms ease-in forwards",
        "drill-exit-backward": "drill-exit-backward 220ms ease-in forwards",
        "miller-col2-enter": "miller-col2-enter 180ms ease-out both",
        "miller-col2-enter-forward": "drill-enter-forward 260ms ease-out both",
        "miller-col2-enter-backward": "drill-enter-backward 260ms ease-out both",
      },
    },
  },
  plugins: [],
}
