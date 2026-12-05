const withOpacity = (variable) => `rgb(var(${variable}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{html,ts}'],
  darkMode: ['selector', '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        surface: {
          DEFAULT: withOpacity('--color-surface'),
          2: withOpacity('--color-surface-2'),
          3: withOpacity('--color-surface-3'),
        },
        content: {
          DEFAULT: withOpacity('--color-text'),
          muted: withOpacity('--color-text-muted'),
        },
        outline: withOpacity('--color-outline'),
        primary: {
          DEFAULT: withOpacity('--color-primary'),
          on: withOpacity('--color-on-primary'),
        },
        success: {
          DEFAULT: withOpacity('--color-success'),
          on: withOpacity('--color-on-success'),
        },
        warning: {
          DEFAULT: withOpacity('--color-warning'),
          on: withOpacity('--color-on-warning'),
        },
        danger: {
          DEFAULT: withOpacity('--color-danger'),
          on: withOpacity('--color-on-danger'),
        },
      },
      borderRadius: {
        token: 'var(--radius-md)',
      },
      minHeight: {
        tap: 'var(--tap-target)',
      },
      minWidth: {
        tap: 'var(--tap-target)',
      },
    },
  },
  plugins: [],
};
