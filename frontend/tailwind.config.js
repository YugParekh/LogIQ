/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        surface: {
          0: '#1e1e1e', // VS Code Editor background
          1: '#252526', // VS Code Sidebar background
          2: '#333333', // VS Code Activity Bar background
          3: '#2d2d2d', // VS Code Inactive Tab background
          4: '#3c3c3c', // VS Code Menu/List item hover background
        },
        ink: {
          DEFAULT: '#cccccc', // Primary text (VS Code light grey)
          secondary: '#bbbbbb', // Secondary text (VS Code mid grey)
          tertiary: '#858585', // Muted/disabled text (VS Code dark grey)
          faint: '#606060', // Border text
        },
        border: {
          DEFAULT: '#2b2b2b', // Standard VS Code divider border
          strong: '#007acc', // Active highlight border (VS Code Blue)
          faint: '#252526', // Light tab border
        },
        accent: {
          DEFAULT: '#007acc', // VS Code Blue
          hover: '#1e8ad6',
          light: 'rgba(0, 122, 204, 0.15)',
          subtle: 'rgba(0, 122, 204, 0.08)',
        },
        green: {
          DEFAULT: '#89d185', // VS Code Green
          light: 'rgba(137, 209, 133, 0.15)',
          subtle: 'rgba(137, 209, 133, 0.08)',
        },
        red: {
          DEFAULT: '#f48771', // VS Code Red/Orange
          light: 'rgba(244, 135, 113, 0.15)',
          subtle: 'rgba(244, 135, 113, 0.06)',
        },
        amber: {
          DEFAULT: '#cca700', // VS Code Amber/Yellow
          light: 'rgba(204, 167, 0, 0.15)',
          subtle: 'rgba(204, 167, 0, 0.08)',
        },
        blue: {
          DEFAULT: '#3794ff', // VS Code Info Blue
          light: 'rgba(55, 148, 255, 0.15)',
          subtle: 'rgba(55, 148, 255, 0.08)',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', '"Fira Code"', 'monospace'],
      },
      fontSize: {
        '2xs': ['10px', '14px'],
        xs:  ['11px', '16px'],
        sm:  ['12px', '18px'],
        base: ['13px', '20px'],
        lg:  ['15px', '22px'],
        xl:  ['18px', '26px'],
        '2xl': ['24px', '32px'],
      },
      borderRadius: {
        DEFAULT: '8px',
        lg: '10px',
        xl: '12px',
        '2xl': '16px',
      },
      boxShadow: {
        sm: '0 1px 2px rgba(0,0,0,0.04)',
        card: '0 1px 3px rgba(0,0,0,0.06), 0 1px 2px rgba(0,0,0,0.04)',
        'card-hover': '0 4px 12px rgba(0,0,0,0.08), 0 1px 3px rgba(0,0,0,0.06)',
        panel: '0 8px 24px rgba(0,0,0,0.06)',
      },
      animation: {
        fadeIn: 'fadeIn 0.3s ease-out both',
        slideUp: 'slideUp 0.35s ease-out both',
        pulseAccent: 'pulseAccent 2s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
