/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * The CSS custom properties that make up a theme, in the order the options
 * page lists them. `color` marks properties that take a plain color, which
 * the options page pairs with a color picker.
 */
export const THEME_PROPERTIES = [
  { name: '--bn-page-background', labelKey: 'propPageBackground', color: true },
  { name: '--bn-font-family', labelKey: 'propFontFamily' },
  { name: '--bn-font-size', labelKey: 'propFontSize' },
  { name: '--bn-crumb-color', labelKey: 'propCrumbColor', color: true },
  { name: '--bn-crumb-background', labelKey: 'propCrumbBackground' },
  { name: '--bn-crumb-border', labelKey: 'propCrumbBorder', color: true },
  { name: '--bn-crumb-radius', labelKey: 'propCrumbRadius' },
  { name: '--bn-crumb-shadow', labelKey: 'propCrumbShadow' },
  { name: '--bn-crumb-text-shadow', labelKey: 'propCrumbTextShadow' },
  { name: '--bn-hover-color', labelKey: 'propHoverColor', color: true },
  { name: '--bn-hover-background', labelKey: 'propHoverBackground' },
  { name: '--bn-hover-border', labelKey: 'propHoverBorder', color: true },
  { name: '--bn-hover-text-shadow', labelKey: 'propHoverTextShadow' },
  { name: '--bn-separator-color', labelKey: 'propSeparatorColor', color: true },
];

const SYSTEM_FONT = 'system-ui, sans-serif';

/** The built-in themes, ported from the original stylesheets. */
export const THEMES = {
  'nova-blue': {
    nameKey: 'themeNovaBlue',
    properties: {
      '--bn-page-background': '#ffffff',
      '--bn-font-family': SYSTEM_FONT,
      '--bn-font-size': '13px',
      '--bn-crumb-color': '#ffffff',
      '--bn-crumb-background':
        'linear-gradient(#70b6f2, #448ed4 50%, #1a62db 51%, #3f8de1)',
      '--bn-crumb-border': '#96cbf8',
      '--bn-crumb-radius': '5px',
      '--bn-crumb-shadow': '0 0 0 1px #777777',
      '--bn-crumb-text-shadow': '0 -1px 0 rgb(0 0 0 / 40%)',
      '--bn-hover-color': '#000000',
      '--bn-hover-background':
        'linear-gradient(#ffe495, #f4c63f 50%, #ecb207 51%, #ffd456)',
      '--bn-hover-border': '#fff1c9',
      '--bn-hover-text-shadow': 'none',
      '--bn-separator-color': '#0000ff',
    },
  },
  'discreet-black': {
    nameKey: 'themeDiscreetBlack',
    properties: {
      '--bn-page-background': '#ffffff',
      '--bn-font-family': SYSTEM_FONT,
      '--bn-font-size': '13px',
      '--bn-crumb-color': '#92c564',
      '--bn-crumb-background': 'linear-gradient(#45494d, #161616)',
      '--bn-crumb-border': '#111111',
      '--bn-crumb-radius': '4px',
      '--bn-crumb-shadow': '0 0 8px rgb(0 0 0 / 40%)',
      '--bn-crumb-text-shadow': '0 0 16px rgb(255 255 255 / 60%)',
      '--bn-hover-color': '#c5e4a9',
      '--bn-hover-background': 'linear-gradient(#45494d, #161616)',
      '--bn-hover-border': '#111111',
      '--bn-hover-text-shadow': '0 0 12px #ffffff',
      '--bn-separator-color': '#a52a2a',
    },
  },
  'simple-white': {
    nameKey: 'themeSimpleWhite',
    properties: {
      '--bn-page-background': '#e7ebf1',
      '--bn-font-family': SYSTEM_FONT,
      '--bn-font-size': '13px',
      '--bn-crumb-color': '#444444',
      '--bn-crumb-background': '#e7ebf1',
      '--bn-crumb-border': '#e7ebf1',
      '--bn-crumb-radius': '0.5em',
      '--bn-crumb-shadow': 'none',
      '--bn-crumb-text-shadow': '0 1px 0 #ffffff',
      '--bn-hover-color': '#062d75',
      '--bn-hover-background': '#f3f6fa',
      '--bn-hover-border': '#cbd0d4',
      '--bn-hover-text-shadow': '0 1px 0 #ffffff',
      '--bn-separator-color': '#444444',
    },
  },
  'simple-blue': {
    nameKey: 'themeSimpleBlue',
    properties: {
      '--bn-page-background': '#ffffff',
      '--bn-font-family': SYSTEM_FONT,
      '--bn-font-size': '13px',
      '--bn-crumb-color': '#444444',
      '--bn-crumb-background': '#ffffff',
      '--bn-crumb-border': '#ffffff',
      '--bn-crumb-radius': '3px',
      '--bn-crumb-shadow': 'none',
      '--bn-crumb-text-shadow': '0 1px 0 #ffffff',
      '--bn-hover-color': '#000000',
      '--bn-hover-background': '#e3f1fa',
      '--bn-hover-border': '#c6e4f2',
      '--bn-hover-text-shadow': '0 1px 0 #ffffff',
      '--bn-separator-color': '#444444',
    },
  },
};

export const DEFAULT_THEME = 'nova-blue';

/**
 * Resolves the theme selected in `settings` to its custom properties and
 * additional CSS. Falls back to the default theme for unknown IDs.
 * @param {{theme: string, customTheme?: {properties?: object, css?: string}}}
 *     settings
 * @returns {{properties: Record<string, string>, css: string}}
 */
export const resolveTheme = (settings) => {
  if (settings.theme === 'custom') {
    return {
      properties: {
        ...THEMES[DEFAULT_THEME].properties,
        ...settings.customTheme?.properties,
      },
      css: settings.customTheme?.css ?? '',
    };
  }
  const theme = THEMES[settings.theme] ?? THEMES[DEFAULT_THEME];
  return { properties: { ...theme.properties }, css: '' };
};

/**
 * Applies a resolved theme to an element (the popup's `<html>`, or a preview
 * host on the options page) and, for additional CSS, to a `<style>` element.
 * @param {HTMLElement} element
 * @param {HTMLStyleElement} styleElement
 * @param {{properties: Record<string, string>, css: string}} theme
 */
export const applyTheme = (element, styleElement, theme) => {
  for (const [name, value] of Object.entries(theme.properties)) {
    element.style.setProperty(name, value);
  }
  styleElement.textContent = theme.css;
};
