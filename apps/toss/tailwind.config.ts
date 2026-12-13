import type { Config } from 'tailwindcss'

// apps/web 의 브랜드 토큰을 그대로 쓴다 (값은 src/index.css 의 CSS 변수)
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        brand: {
          violet: {
            50: 'hsl(var(--color-v50))',
            75: 'hsl(var(--color-v75))',
            100: 'hsl(var(--color-v100))',
            300: 'hsl(var(--color-v300))',
            400: 'hsl(var(--color-v400))',
          },
          gray: {
            50: 'hsl(var(--color-g50))',
            75: 'hsl(var(--color-g75))',
            100: 'hsl(var(--color-g100))',
            200: 'hsl(var(--color-g200))',
            500: 'hsl(var(--color-g500))',
          },
        },
      },
    },
  },
  plugins: [],
} satisfies Config
