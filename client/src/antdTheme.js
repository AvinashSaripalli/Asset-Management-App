/**
 * AssetFlow design system - Modern SaaS light.
 * Indigo primary, cool-slate neutrals, generous radii, quiet shadows.
 * Consumed by ConfigProvider in main.jsx.
 */
export const antdTheme = {
  token: {
    colorPrimary: '#4F46E5',
    colorInfo: '#0EA5E9',
    colorSuccess: '#10B981',
    colorWarning: '#F59E0B',
    colorError: '#EF4444',
    colorLink: '#4F46E5',

    colorTextBase: '#0B1220',
    colorText: '#1E293B',
    colorTextSecondary: '#64748B',
    colorTextTertiary: '#94A3B8',
    colorTextQuaternary: '#CBD5E1',

    colorBgBase: '#FFFFFF',
    colorBgLayout: '#F6F7FB',
    colorBgContainer: '#FFFFFF',
    colorBgElevated: '#FFFFFF',
    colorFillSecondary: '#F1F5F9',
    colorFillTertiary: '#F5F6FA',

    colorBorder: '#E5E9F0',
    colorBorderSecondary: '#EEF1F6',

    borderRadius: 10,
    borderRadiusLG: 16,
    borderRadiusSM: 8,
    borderRadiusXS: 6,

    fontFamily: '"Plus Jakarta Sans", "Inter", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
    fontSize: 14,
    fontWeightStrong: 700,
    controlHeight: 38,
    controlHeightLG: 44,
    controlHeightSM: 30,

    boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)',
    boxShadowSecondary: '0 12px 32px rgba(15, 23, 42, 0.10)',
    boxShadowTertiary: '0 1px 3px rgba(15, 23, 42, 0.06)',

    wireframe: false,
  },
  components: {
    Layout: {
      headerBg: 'rgba(255, 255, 255, 0.86)',
      headerHeight: 68,
      headerPadding: '0 28px',
      siderBg: '#0B1220',
      bodyBg: '#F6F7FB',
    },
    Menu: {
      itemBg: 'transparent',
      subMenuItemBg: 'transparent',
      itemBorderRadius: 10,
      itemHeight: 40,
      itemMarginInline: 10,
      itemMarginBlock: 2,
      itemSelectedBg: 'rgba(99, 102, 241, 0.24)',
      itemSelectedColor: '#E0E7FF',
      itemHoverBg: 'rgba(148, 163, 184, 0.10)',
      itemHoverColor: '#F8FAFC',
      itemColor: '#94A3B8',
      groupTitleColor: '#5B6779',
      groupTitleFontSize: 10,
      groupTitleLineHeight: '22px',
      iconSize: 18,
      collapsedIconSize: 18,
      activeBarBorderWidth: 0,
    },
    Button: {
      borderRadius: 10,
      borderRadiusLG: 12,
      fontWeight: 600,
      paddingInline: 16,
      defaultBorderColor: '#E2E8F0',
      defaultColor: '#334155',
      primaryShadow: '0 6px 16px rgba(79, 70, 229, 0.22)',
      defaultShadow: 'none',
      dangerShadow: '0 6px 16px rgba(239, 68, 68, 0.20)',
    },
    Card: {
      borderRadiusLG: 16,
      headerFontSize: 15,
      headerHeight: 56,
      colorBorderSecondary: '#EEF1F6',
    },
    Table: {
      headerBg: '#F8FAFC',
      headerColor: '#64748B',
      headerSplitColor: 'transparent',
      borderColor: '#EEF1F6',
      headerBorderRadius: 10,
      cellFontSize: 13,
      headerFontSize: 11.5,
      rowHoverBg: '#F8FAFC',
      rowSelectedBg: '#EEF2FF',
      rowSelectedHoverBg: '#E0E7FF',
      cellPaddingBlock: 13,
      cellPaddingInline: 16,
      footerBg: 'transparent',
    },
    Input: {
      borderRadius: 10,
      paddingBlock: 7,
      activeShadow: '0 0 0 3px rgba(79, 70, 229, 0.12)',
      hoverBorderColor: '#C7D2FE',
      activeBorderColor: '#6366F1',
    },
    Select: {
      borderRadius: 10,
      optionSelectedBg: '#EEF2FF',
      optionSelectedColor: '#3730A3',
      optionActiveBg: '#F5F6FA',
    },
    Modal: {
      borderRadiusLG: 18,
      titleFontSize: 18,
      contentBg: '#FFFFFF',
      headerBg: '#FFFFFF',
    },
    Drawer: {
      paddingLG: 24,
    },
    Tabs: {
      inkBarColor: '#4F46E5',
      itemSelectedColor: '#3730A3',
      itemHoverColor: '#4F46E5',
      itemColor: '#64748B',
      titleFontSize: 14,
      horizontalItemGutter: 24,
      horizontalItemPadding: '10px 2px',
    },
    Tag: {
      borderRadiusSM: 8,
      defaultBg: '#F5F6FA',
      defaultColor: '#475569',
    },
    Pagination: {
      itemActiveBg: '#EEF2FF',
      itemSize: 34,
      itemSizeSM: 28,
      borderRadius: 8,
    },
    Segmented: {
      itemSelectedBg: '#FFFFFF',
      trackBg: '#F1F5F9',
      itemColor: '#64748B',
      itemHoverColor: '#334155',
      itemSelectedColor: '#1E293B',
      trackPadding: 3,
    },
    Progress: {
      defaultColor: '#6366F1',
      remainingColor: '#EEF1F6',
      lineBorderRadius: 999,
    },
    Alert: {
      borderRadiusLG: 12,
      defaultPadding: '12px 16px',
      withDescriptionPadding: '16px 20px',
    },
    Descriptions: {
      labelBg: '#F8FAFC',
    },
    List: {
      itemPadding: '13px 0',
      descriptionFontSize: 12.5,
    },
    Divider: {
      colorSplit: '#EEF1F6',
    },
    Dropdown: {
      borderRadiusLG: 14,
      paddingBlock: 8,
      controlItemBgHover: '#F5F6FA',
    },
    Tooltip: {
      borderRadius: 8,
      colorBgSpotlight: '#0F172A',
    },
    Avatar: {
      groupBorderColor: '#FFFFFF',
    },
    Statistic: {
      contentFontSize: 24,
      titleFontSize: 12.5,
    },
    Typography: {
      titleMarginBottom: 0,
      titleMarginTop: 0,
    },
    Skeleton: {
      gradientFromColor: 'rgba(15, 23, 42, 0.04)',
      gradientToColor: 'rgba(15, 23, 42, 0.08)',
    },
  },
};

export default antdTheme;
