/** NoraWealth design tokens. Colour values are used only through useTheme(), never written in screens. */
export const font = {
  regular: 'FamiljenGrotesk_400Regular', medium: 'FamiljenGrotesk_500Medium', semibold: 'FamiljenGrotesk_600SemiBold', bold: 'FamiljenGrotesk_700Bold',
};
/** 4-point spacing scale. */
export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32 };
export const radius = { control: 10, panel: 18 };

// Brand panel: the same in both themes.
export const brandPanel = { panel: '#0F4D3A', onPanel: '#EAF3EC', onPanelMuted: '#A9C9BA', panelTrack: '#2C6A55', panelRaised: '#0B3F2F', gold: '#E5A823', onGold: '#1D1604',
  // The panel is dark in both themes, so the salary band takes brighter bucket colours there.
  panelSlots: ['#63C7A0', '#E5A823', '#C98BD6', '#EE7F57', '#6FAAE8', '#93CC5C', '#A9B6C1', '#E88BAF'],
};

export const themes = {
  light: {
    ...brandPanel, bg: '#F1F5F2', surface: '#FFFFFF', field: '#FFFFFF', pressed: '#E4ECE7', ink: '#12231B', muted: '#56675E', line: '#D5E0D9', track: '#DFE8E2',
    action: '#0F4D3A', onAction: '#FFFFFF', link: '#0F6248', good: '#176B45', bad: '#AE3620', badBg: '#F9E5E0', warnBg: '#FBEFD2', warnInk: '#6B4A05',
    // Bucket colours: checked for colour-blind separation between neighbours.
    slots: ['#148060', '#D9981E', '#8E3F78', '#D8633A', '#2F72B8', '#5B9E2F', '#6B7A86', '#C2497A'],
  },
  dark: {
    ...brandPanel, bg: '#0B1812', surface: '#15271F', field: '#15271F', pressed: '#1F382D', ink: '#EDF4EF', muted: '#9DB0A5', line: '#2A4538', track: '#284236',
    action: '#E5A823', onAction: '#1D1604', link: '#7FD1AE', good: '#6CD3A0', bad: '#F2917C', badBg: '#40221B', warnBg: '#3A2E10', warnInk: '#F0CF83',
    slots: ['#2F9E78', '#C98A1B', '#A868B8', '#DB6238', '#4A8FD6', '#6FA83A', '#8796A3', '#D4608F'],
  },
};
export type Theme = typeof themes.light;
