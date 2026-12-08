import React, { useId, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import type { FaqItem } from '@/utils/structuredData'
import SectionHeader from '@/components/ui/SectionHeader'
import { cn } from '@/utils/cn'

interface FaqSectionProps {
  items: FaqItem[]
  id?: string
  className?: string
}

/**
 * Acordeón de preguntas frecuentes. La altura se anima con la transición de
 * `grid-template-rows` (0fr → 1fr), que no necesita medir el contenido. La
 * respuesta cerrada lleva `invisible`: sale del árbol de accesibilidad y del
 * orden de tabulación igual que con `hidden`, pero deja animar el cierre.
 */
const FaqSection: React.FC<FaqSectionProps> = ({ items, id, className }) => {
  const baseId = useId()
  const [openIndex, setOpenIndex] = useState<number | null>(null)

  const toggle = (index: number) => {
    setOpenIndex((prev) => (prev === index ? null : index))
  }

  return (
    <section id={id} className={className} aria-labelledby={`${baseId}-heading`}>
      <SectionHeader id={`${baseId}-heading`} eyebrow="Dudas habituales" title="Preguntas frecuentes" />

      <div className="divide-y divide-line overflow-hidden rounded-card border border-line/70 bg-surface shadow-raised">
        {items.map((item, index) => {
          const isOpen = openIndex === index
          const questionId = `${baseId}-q-${index}`
          const answerId = `${baseId}-a-${index}`

          return (
            <div key={item.question} className={cn('transition-colors duration-300', isOpen && 'bg-surface-muted/50')}>
              <h3 className="text-base font-semibold text-content">
                <button
                  type="button"
                  id={questionId}
                  className="flex min-h-[56px] w-full touch-manipulation items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:text-link focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-500 sm:px-6"
                  aria-expanded={isOpen}
                  aria-controls={answerId}
                  onClick={() => toggle(index)}
                >
                  <span>{item.question}</span>
                  <span
                    className={cn(
                      'flex h-8 w-8 shrink-0 items-center justify-center rounded-full ring-1 ring-inset transition-[transform,background-color,color] duration-300',
                      isOpen
                        ? 'rotate-180 bg-primary-600 text-white ring-primary-600 dark:bg-primary-500 dark:ring-primary-500'
                        : 'bg-surface text-content-subtle ring-line'
                    )}
                    aria-hidden
                  >
                    <ChevronDown className="h-4 w-4" />
                  </span>
                </button>
              </h3>
              <div
                id={answerId}
                role="region"
                aria-labelledby={questionId}
                className={cn(
                  'grid transition-[grid-template-rows,visibility] duration-300 ease-out motion-reduce:transition-none',
                  isOpen ? 'visible grid-rows-[1fr]' : 'invisible grid-rows-[0fr]'
                )}
              >
                <div className="overflow-hidden">
                  <p className="max-w-3xl px-5 pb-5 text-sm leading-relaxed text-content-muted sm:px-6">
                    {item.answer}
                  </p>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}

export default FaqSection
