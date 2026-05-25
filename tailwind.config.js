/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        // Palette inspirée des overlays Champions League / outils pro vidéo
        // Noir profond, accents cyan/électrique
        ink: {
          950: "#06080b",    // fond extrême (zones vidéo, modales)
          900: "#0a0d12",    // fond principal
          850: "#0e1218",    // panneaux
          800: "#141922",    // surfaces élevées
          700: "#1c2230",    // hover sur panneaux
          600: "#262d3d",    // borders subtiles
          500: "#3a4256",    // borders fortes / dividers
          400: "#5a6378",    // text muted
          300: "#7e8699",    // text secondary
          200: "#b4bccb",    // text primary atténué
          100: "#e8ecf3",    // text primary
          50: "#f5f7fb",     // text emphasis
        },
        // Bleu électrique sport - inspiration Champions League
        electric: {
          50: "#e6f3ff",
          100: "#cce7ff",
          200: "#99cfff",
          300: "#5db3ff",
          400: "#2a96ff",
          500: "#0078ff",   // accent principal
          600: "#005fd9",
          700: "#0048a8",
          800: "#003278",
          900: "#001f4d",
        },
        // Vert terrain pour les indicateurs in/out / actif
        pitch: {
          400: "#4ade80",
          500: "#22c55e",
          600: "#16a34a",
        },
        // Rouge pour erreurs / out point
        ember: {
          400: "#fb7185",
          500: "#f43f5e",
          600: "#e11d48",
        },
        // Amber pour markers / warnings
        flare: {
          400: "#fbbf24",
          500: "#f59e0b",
          600: "#d97706",
        },
      },
      fontFamily: {
        sans: ['"Geist"', '"Inter"', "system-ui", "sans-serif"],
        mono: ['"Geist Mono"', '"JetBrains Mono"', '"SF Mono"', "Menlo", "monospace"],
        display: ['"Geist"', "system-ui", "sans-serif"],
      },
      fontSize: {
        // Échelle typographique précise
        '2xs': ['0.6875rem', { lineHeight: '1rem', letterSpacing: '0.02em' }],
        'tc-xl': ['1.5rem', { lineHeight: '1', letterSpacing: '-0.02em', fontWeight: '500' }],
        'tc-2xl': ['2rem', { lineHeight: '1', letterSpacing: '-0.03em', fontWeight: '500' }],
      },
      letterSpacing: {
        'tracked': '0.08em',
        'tracked-wide': '0.14em',
      },
      boxShadow: {
        'panel': '0 1px 0 0 rgba(255,255,255,0.04) inset, 0 0 0 1px rgba(255,255,255,0.02)',
        'glow-electric': '0 0 0 1px rgb(0 120 255 / 0.4), 0 0 20px rgb(0 120 255 / 0.15)',
        'glow-pitch': '0 0 0 1px rgb(34 197 94 / 0.4), 0 0 20px rgb(34 197 94 / 0.15)',
      },
      animation: {
        'pulse-soft': 'pulse-soft 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'fade-in': 'fade-in 200ms ease-out',
        'slide-up': 'slide-up 300ms cubic-bezier(0.16, 1, 0.3, 1)',
      },
      keyframes: {
        'pulse-soft': {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.5' },
        },
        'fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        'slide-up': {
          from: { opacity: '0', transform: 'translateY(8px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
      },
    },
  },
  plugins: [],
};
