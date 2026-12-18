import React, { ReactNode } from 'react'
import { LucideIcon } from 'lucide-react'

export interface TabItem {
  id: string
  label: string
  icon?: LucideIcon
  badge?: number | string
  content: ReactNode
}

interface TabsProps {
  items: TabItem[]
  defaultTab?: string
  onChange?: (tabId: string) => void
  className?: string
  variant?: 'default' | 'pills' | 'underline'
}

const Tabs: React.FC<TabsProps> = ({
  items,
  defaultTab,
  onChange,
  className = '',
  variant = 'pills',
}) => {
  const [activeTab, setActiveTab] = React.useState(defaultTab || items[0]?.id || '')

  React.useEffect(() => {
    if (defaultTab) {
      setActiveTab(defaultTab)
    }
  }, [defaultTab])

  const handleTabChange = (tabId: string) => {
    setActiveTab(tabId)
    onChange?.(tabId)
  }

  const activeContent = items.find((item) => item.id === activeTab)?.content

  const getTabButtonClasses = (isActive: boolean) => {
    const baseClasses =
      'flex items-center gap-2 px-3 sm:px-4 py-2 min-h-[44px] text-sm font-semibold transition-[color,background-color,box-shadow] duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 rounded-xl whitespace-nowrap'

    if (variant === 'pills') {
      return `${baseClasses} ${
        isActive
          ? 'bg-surface text-content shadow-[0_1px_2px_rgb(15_23_42/0.08),0_2px_8px_-2px_rgb(15_23_42/0.1)] ring-1 ring-line/60 dark:bg-surface-raised'
          : 'text-content-muted hover:text-content'
      }`
    }

    if (variant === 'underline') {
      return `${baseClasses} rounded-none border-b-2 ${
        isActive
          ? 'border-primary-600 text-brand-strong'
          : 'border-transparent text-content-subtle hover:text-content-muted hover:border-line-strong'
      }`
    }

    return `${baseClasses} ${
      isActive
        ? 'bg-surface text-brand-strong border-b-2 border-primary-600'
        : 'text-content-subtle hover:text-content-muted hover:bg-surface-muted'
    }`
  }

  return (
    <div className={className}>
      <div className={`mb-6 ${variant === 'underline' || variant === 'default' ? 'border-b border-line' : ''}`}>
        <nav
          className={`flex gap-1 overflow-x-auto scrollbar-none ${
            variant === 'pills' ? 'w-fit max-w-full rounded-2xl bg-surface-muted p-1 ring-1 ring-inset ring-line/60' : 'pb-1'
          }`}
          aria-label="Secciones"
          role="tablist"
        >
          {items.map((item) => {
            const Icon = item.icon
            const isActive = activeTab === item.id

            return (
              <button
                key={item.id}
                onClick={() => handleTabChange(item.id)}
                className={getTabButtonClasses(isActive)}
                aria-selected={isActive}
                role="tab"
                aria-controls={`tab-panel-${item.id}`}
                id={`tab-${item.id}`}
              >
                {Icon && <Icon className="hidden h-4 w-4 sm:block" aria-hidden="true" />}
                <span>{item.label}</span>
                {item.badge !== undefined && (
                  <span
                    className={`num ml-0.5 rounded-full px-2 py-0.5 text-xs ${
                      isActive ? 'bg-brand-subtle text-brand-strong' : 'bg-line/70 text-content-muted'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            )
          })}
        </nav>
      </div>

      <div
        role="tabpanel"
        id={`tab-panel-${activeTab}`}
        aria-labelledby={`tab-${activeTab}`}
        className="tab-content"
      >
        {activeContent}
      </div>
    </div>
  )
}

export default Tabs
