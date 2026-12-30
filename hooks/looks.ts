import type { Kind } from '../types'

type Look = { text: string; color: string; icon: string }

const CRUST = '#11111b'

// Catppuccin Mocha's peach, red and green: with a dark icon, they read well on Latte too.
export const LOOKS: Record<Kind, Look> = {
  waiting: {
    text: 'Claude is waiting for you',
    color: '#fab387',
    icon: '<g class="bell"><path d="M10 5a2 2 0 1 1 4 0a7 7 0 0 1 4 6v3a4 4 0 0 0 2 3h-16a4 4 0 0 0 2 -3v-3a7 7 0 0 1 4 -6"/><path d="M9 17v1a3 3 0 0 0 6 0v-1"/></g>',
  },
  failed: {
    text: 'A session failed',
    color: '#f38ba8',
    icon: '<path d="M18 6l-12 12M6 6l12 12"/>',
  },
  done: {
    text: 'Task finished',
    color: '#a6e3a1',
    icon: '<path d="M5 12l5 5l10 -10"/>',
  },
}

/** The icon on its tile. The bell rings twice, unless the system asks for less motion. */
export const drawIcon = ({ color, icon }: Look): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="34" height="34" viewBox="0 0 34 34">
<style>.bell{transform-origin:12px 4px;animation:ring .7s ease-in-out 2}
@keyframes ring{0%,100%{transform:rotate(0)}25%{transform:rotate(14deg)}75%{transform:rotate(-14deg)}}
@media (prefers-reduced-motion:reduce){.bell{animation:none}}</style>
<rect width="34" height="34" rx="10" fill="${color}"/>
<g transform="translate(7 7) scale(.8334)" fill="none" stroke="${CRUST}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${icon}</g>
</svg>`
