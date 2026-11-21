import { definePreset } from '@primeuix/themes';
import Aura from '@primeuix/themes/aura';

/**
 * Preset Aura con la paleta Flat UI del proyecto (ver CLAUDE.md).
 * Primario = blue-jeans. Para texto blanco sobre primario se usa #2F6DB8 (contraste AA).
 */
export const KioscoPreset = definePreset(Aura, {
  primitive: {
    borderRadius: { none: '0', xs: '2px', sm: '4px', md: '6px', lg: '8px', xl: '12px' },
  },
  semantic: {
    primary: {
      50: '#eef5fd',
      100: '#d6e6fa',
      200: '#b3d0f5',
      300: '#8cb8f1',
      400: '#5D9CEC', // blue-jeans claro
      500: '#4A89DC', // blue-jeans oscuro
      600: '#2F6DB8', // azul texto
      700: '#285c9b',
      800: '#214b7e',
      900: '#1a3a62',
      950: '#112745',
    },
    colorScheme: {
      light: {
        primary: {
          color: '{primary.600}',
          contrastColor: '#ffffff',
          hoverColor: '{primary.700}',
          activeColor: '{primary.800}',
        },
        text: { color: '#2B3038', mutedColor: '#656D78' },
        content: { borderColor: '#CCD1D9' },
      },
      dark: {
        primary: {
          color: '{primary.400}',
          contrastColor: '#2B3038',
          hoverColor: '{primary.300}',
          activeColor: '{primary.200}',
        },
      },
    },
  },
});
