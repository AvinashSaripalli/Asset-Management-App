import { createTheme } from '@mui/material/styles';

/**
 * Calm, modern enterprise MUI theme (flat 1px borders, crisp typography, restrained semantic status colors).
 */
const theme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: '#0F172A',
      light: '#334155',
      dark: '#020617',
      contrastText: '#FFFFFF',
    },
    secondary: {
      main: '#4F46E5',
      light: '#818CF8',
      dark: '#3730A3',
    },
    background: {
      default: '#F8FAFC',
      paper: '#FFFFFF',
    },
    text: {
      primary: '#0F172A',
      secondary: '#475569',
    },
    divider: '#E2E8F0',
    success: {
      main: '#059669',
      light: '#ECFDF5',
    },
    warning: {
      main: '#D97706',
      light: '#FFFBEB',
    },
    error: {
      main: '#DC2626',
      light: '#FEF2F2',
    },
    info: {
      main: '#0284C7',
      light: '#F0F9FF',
    },
  },
  typography: {
    fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    h4: { fontWeight: 700, letterSpacing: '-0.025em', fontSize: '1.5rem', lineHeight: 1.2 },
    h5: { fontWeight: 700, letterSpacing: '-0.015em', fontSize: '1.25rem' },
    h6: { fontWeight: 600, letterSpacing: '-0.01em', fontSize: '1rem' },
    h3: { fontWeight: 800, letterSpacing: '-0.03em', fontSize: '2rem', lineHeight: 1.15, fontVariantNumeric: 'tabular-nums' },
    subtitle2: { fontWeight: 600, fontSize: '0.8125rem' },
    body2: { fontSize: '0.875rem', color: '#475569' },
    button: { textTransform: 'none', fontWeight: 600, fontSize: '0.875rem' },
  },
  shape: {
    borderRadius: 10,
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          backgroundColor: '#F8FAFC',
          WebkitFontSmoothing: 'antialiased',
          '& ::selection': { backgroundColor: '#C7D2FE', color: '#1E1B4B' },
          '& ::-webkit-scrollbar': { width: 10, height: 10 },
          '& ::-webkit-scrollbar-track': { background: 'transparent' },
          '& ::-webkit-scrollbar-thumb': { backgroundColor: '#CBD5E1', borderRadius: 8, border: '2px solid #F8FAFC' },
          '& ::-webkit-scrollbar-thumb:hover': { backgroundColor: '#94A3B8' },
          '& *:focus-visible': { outline: '2px solid #4F46E5', outlineOffset: 2 },
        },
        '@media print': {
          '.no-print, .MuiDrawer-root, .MuiAppBar-root': {
            display: 'none !important',
          },
          main: {
            padding: '0 !important',
            margin: '0 !important',
            maxWidth: '100% !important',
          },
          body: {
            backgroundColor: '#FFFFFF !important',
          },
        },
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: {
          borderRadius: 8,
          paddingInline: 14,
          paddingBlock: 7,
        },
        outlined: {
          borderColor: '#E2E8F0',
          color: '#0F172A',
          backgroundColor: '#FFFFFF',
          '&:hover': {
            backgroundColor: '#F8FAFC',
            borderColor: '#CBD5E1',
          },
        },
      },
    },
    MuiAppBar: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        root: {
          border: 'none',
          borderBottom: '1px solid #E2E8F0',
          backgroundImage: 'none',
        },
      },
    },
    MuiPaper: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        root: {
          border: '1px solid #E2E8F0',
          backgroundImage: 'none',
        },
      },
    },
    MuiCard: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        root: {
          border: '1px solid #E2E8F0',
          borderRadius: 12,
          boxShadow: '0 1px 2px 0 rgba(15, 23, 42, 0.04)',
          transition: 'border-color 0.15s ease, box-shadow 0.15s ease',
        },
      },
    },
    MuiDrawer: {
      styleOverrides: {
        paper: {
          border: 'none',
          borderLeft: '1px solid #E2E8F0',
        },
      },
    },
    MuiTextField: {
      defaultProps: {
        size: 'small',
        variant: 'outlined',
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          backgroundColor: '#FFFFFF',
          '& fieldset': { borderColor: '#E2E8F0' },
          '&:hover fieldset': { borderColor: '#94A3B8' },
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          borderRadius: 6,
          fontWeight: 600,
          fontSize: '0.75rem',
        },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        head: {
          backgroundColor: '#F8FAFC',
          color: '#475569',
          fontWeight: 600,
          fontSize: '0.75rem',
          textTransform: 'uppercase',
          letterSpacing: '0.04em',
          borderBottom: '1px solid #E2E8F0',
        },
        body: {
          fontSize: '0.875rem',
          borderBottom: '1px solid #F1F5F9',
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          borderRadius: 16,
          boxShadow: '0 24px 48px -12px rgba(15, 23, 42, 0.25)',
        },
      },
    },
    MuiDialogTitle: {
      styleOverrides: {
        root: { fontSize: '1.05rem' },
      },
    },
    MuiMenu: {
      styleOverrides: {
        paper: {
          borderRadius: 12,
          marginTop: 4,
          border: '1px solid #E2E8F0',
          boxShadow: '0 12px 24px -8px rgba(15, 23, 42, 0.18)',
        },
        list: { padding: 6 },
      },
    },
    MuiMenuItem: {
      styleOverrides: {
        root: { borderRadius: 8, fontSize: '0.875rem' },
      },
    },
    MuiTooltip: {
      styleOverrides: {
        tooltip: {
          backgroundColor: '#0F172A',
          borderRadius: 8,
          fontSize: '0.72rem',
          fontWeight: 500,
          padding: '6px 10px',
        },
        arrow: { color: '#0F172A' },
      },
    },
    MuiAlert: {
      styleOverrides: {
        root: { borderRadius: 10, alignItems: 'center' },
      },
    },
    MuiAvatar: {
      styleOverrides: {
        root: { fontWeight: 700 },
      },
    },
    MuiIconButton: {
      styleOverrides: {
        root: { borderRadius: 8 },
      },
    },
    MuiTab: {
      styleOverrides: {
        root: { textTransform: 'none', fontWeight: 600, fontSize: '0.85rem' },
      },
    },
    MuiLinearProgress: {
      styleOverrides: {
        root: { borderRadius: 4, height: 6 },
        bar: { borderRadius: 4 },
      },
    },
    MuiSkeleton: {
      defaultProps: { animation: 'wave' },
      styleOverrides: {
        root: { borderRadius: 8 },
      },
    },
  },
});

export default theme;
