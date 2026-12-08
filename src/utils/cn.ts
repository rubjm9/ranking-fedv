import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

/**
 * `tailwind-merge` no conoce los tokens propios del tema: sin esto trataría
 * `text-eyebrow` como un color y lo descartaría al combinarlo con
 * `text-content-subtle` (y lo mismo con sombras y radios propios).
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': [{ text: ['display-sm', 'display-md', 'display-lg', 'eyebrow'] }],
      shadow: [{ shadow: ['raised', 'lifted', 'overlay', 'inner-line'] }],
      rounded: [{ rounded: ['control', 'card'] }],
    },
  },
})

/**
 * Compone clases de Tailwind resolviendo conflictos: la última gana.
 *
 * `clsx` aplana condicionales y `twMerge` descarta las clases que compiten
 * entre sí (`px-2 px-4` → `px-4`), lo que permite sobrescribir estilos desde
 * la prop `className` de un componente sin duplicar utilidades.
 */
export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs))
