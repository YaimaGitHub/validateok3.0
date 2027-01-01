'use client'

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { CheckCircle2, Crown, Database, Key, Lock, type LucideIcon } from 'lucide-react'
import { GenerateLicenseForm } from '@/components/license/generate-license-form'
import { GenerateVipLicenseForm } from '@/components/license/generate-vip-license-form'
import { MasterPasswordHashForm } from '@/components/license/master-password-form'
import { ValidateExistingLicenseForm } from '@/components/license/validate-existing-license-form'
import { ValidateLicenseForm } from '@/components/license/validate-license-form'

type SectionId = 'generate' | 'vip' | 'validate' | 'existing' | 'master'

type Section = {
  id: SectionId
  label: string
  hint: string
  icon: LucideIcon
  vip: boolean
  panel: ReactNode
}

const SECTIONS: readonly Section[] = [
  {
    id: 'generate',
    label: 'Generar licencia existente',
    hint: 'Clave estándar',
    icon: Key,
    vip: false,
    panel: <GenerateLicenseForm />,
  },
  {
    id: 'vip',
    label: 'Generar licencia VIP',
    hint: 'Acceso total',
    icon: Crown,
    vip: true,
    panel: <GenerateVipLicenseForm />,
  },
  {
    id: 'validate',
    label: 'Validar licencia',
    hint: 'Verificar clave',
    icon: CheckCircle2,
    vip: false,
    panel: <ValidateLicenseForm />,
  },
  {
    id: 'existing',
    label: 'Validar existente',
    hint: 'Datos lic_info',
    icon: Database,
    vip: false,
    panel: <ValidateExistingLicenseForm />,
  },
  {
    id: 'master',
    label: 'MASTER_PASSWORD_HASH',
    hint: 'Hash bcrypt',
    icon: Lock,
    vip: false,
    panel: <MasterPasswordHashForm />,
  },
]

const SECTION_IDS: readonly string[] = SECTIONS.map((section) => section.id)
const DEFAULT_SECTION_ID: SectionId = 'generate'
const STORAGE_KEY = 'uplink.license.section'
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'
const TAB_ID_PREFIX = 'license-tab'
const PANEL_ID_PREFIX = 'license-panel'

function isSectionId(value: string): value is SectionId {
  return SECTION_IDS.includes(value)
}

function readHashSection(): SectionId | null {
  const hash = window.location.hash.replace(/^#\/?/, '')
  return isSectionId(hash) ? hash : null
}

function readStoredSection(): SectionId | null {
  try {
    const stored = window.sessionStorage.getItem(STORAGE_KEY)
    return stored && isSectionId(stored) ? stored : null
  } catch {
    return null
  }
}

export function LicenseSectionTabs() {
  const [activeId, setActiveId] = useState<SectionId>(DEFAULT_SECTION_ID)
  const navRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const tabRefs = useRef<Partial<Record<SectionId, HTMLButtonElement | null>>>({})

  const updateEdgeFade = useCallback(() => {
    const nav = navRef.current
    const list = listRef.current
    if (!nav || !list) return

    if (list.scrollWidth <= list.clientWidth + 1) {
      nav.dataset.overflow = 'false'
      nav.dataset.fade = ''
      return
    }

    const atStart = list.scrollLeft <= 2
    const atEnd = list.scrollLeft + list.clientWidth >= list.scrollWidth - 2
    nav.dataset.overflow = 'true'
    nav.dataset.fade = atStart && atEnd ? '' : atStart ? 'end' : atEnd ? 'start' : 'both'
  }, [])

  const scrollTabIntoView = useCallback(
    (id: SectionId, options: { onlyIfHidden: boolean; smooth: boolean }) => {
      const list = listRef.current
      const tab = tabRefs.current[id]
      if (!list || !tab || list.scrollWidth <= list.clientWidth + 1) return

      if (options.onlyIfHidden) {
        const viewStart = list.scrollLeft
        const viewEnd = viewStart + list.clientWidth
        const isVisible = tab.offsetLeft >= viewStart - 4 && tab.offsetLeft + tab.offsetWidth <= viewEnd + 4
        if (isVisible) return
      }

      const maxScroll = list.scrollWidth - list.clientWidth
      const centered = tab.offsetLeft - (list.clientWidth - tab.offsetWidth) / 2
      const target = Math.min(Math.max(centered, 0), maxScroll)
      if (Math.abs(list.scrollLeft - target) < 2) return

      const smooth = options.smooth && !window.matchMedia(REDUCED_MOTION_QUERY).matches
      list.scrollTo({ left: target, behavior: smooth ? 'smooth' : 'auto' })
    },
    [],
  )

  const syncLayout = useCallback(() => {
    const list = listRef.current
    const tab = tabRefs.current[activeId]
    if (!list || !tab) return

    list.style.setProperty('--tab-x', `${tab.offsetLeft}px`)
    list.style.setProperty('--tab-y', `${tab.offsetTop}px`)
    list.style.setProperty('--tab-w', `${tab.offsetWidth}px`)
    list.style.setProperty('--tab-h', `${tab.offsetHeight}px`)
    list.dataset.ready = 'true'
    updateEdgeFade()
    // Al cambiar entre móvil (carril con scroll) y escritorio, la pestaña activa
    // puede quedar fuera de vista: se recoloca sin animación.
    scrollTabIntoView(activeId, { onlyIfHidden: true, smooth: false })
  }, [activeId, scrollTabIntoView, updateEdgeFade])

  // Restaura la última sección después de hidratar: el HTML del servidor y el
  // primer render del cliente siempre coinciden, así que no hay desajustes SSR.
  useEffect(() => {
    const fromUrl = readHashSection()
    const restored = fromUrl ?? readStoredSection()
    if (restored && restored !== DEFAULT_SECTION_ID) setActiveId(restored)

    const handleHashChange = () => {
      const fromHash = readHashSection()
      if (fromHash) setActiveId(fromHash)
    }

    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [])

  const activate = useCallback((id: SectionId) => {
    setActiveId(id)
    try {
      window.sessionStorage.setItem(STORAGE_KEY, id)
    } catch {
      // sessionStorage puede estar bloqueado; el hash de la URL sigue recordando la sección.
    }
    const url = new URL(window.location.href)
    if (url.hash !== `#${id}`) {
      url.hash = id
      window.history.replaceState(window.history.state, '', url)
    }
  }, [])

  useEffect(() => {
    syncLayout()

    const list = listRef.current
    if (!list) return

    const observer = new ResizeObserver(syncLayout)
    observer.observe(list)
    Object.values(tabRefs.current).forEach((tab) => {
      if (tab) observer.observe(tab)
    })

    let cancelled = false
    document.fonts?.ready
      .then(() => {
        if (!cancelled) syncLayout()
      })
      .catch(() => {})

    return () => {
      cancelled = true
      observer.disconnect()
    }
  }, [syncLayout])

  useEffect(() => {
    scrollTabIntoView(activeId, { onlyIfHidden: false, smooth: true })
  }, [activeId, scrollTabIntoView])

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const lastIndex = SECTIONS.length - 1
    let nextIndex: number | null = null

    if (event.key === 'ArrowRight') nextIndex = index === lastIndex ? 0 : index + 1
    else if (event.key === 'ArrowLeft') nextIndex = index === 0 ? lastIndex : index - 1
    else if (event.key === 'Home') nextIndex = 0
    else if (event.key === 'End') nextIndex = lastIndex

    if (nextIndex !== null) {
      event.preventDefault()
      const nextId = SECTIONS[nextIndex].id
      activate(nextId)
      tabRefs.current[nextId]?.focus()
      return
    }

    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      activate(SECTIONS[index].id)
    }
  }

  const activeSection = SECTIONS.find((section) => section.id === activeId) ?? SECTIONS[0]

  return (
    <div ref={navRef} className="license-nav">
      <div
        ref={listRef}
        role="tablist"
        aria-label="Secciones de licencias"
        aria-orientation="horizontal"
        className="license-nav-scroll"
        onScroll={updateEdgeFade}
      >
        <span
          className="license-nav-indicator"
          aria-hidden="true"
          data-tone={activeSection.vip ? 'vip' : 'neon'}
        >
          <span className="license-nav-indicator-vip" />
        </span>

        {SECTIONS.map((section, index) => {
          const isActive = section.id === activeId
          const Icon = section.icon

          return (
            <button
              key={section.id}
              ref={(node) => {
                tabRefs.current[section.id] = node
              }}
              type="button"
              role="tab"
              id={`${TAB_ID_PREFIX}-${section.id}`}
              aria-selected={isActive}
              aria-controls={`${PANEL_ID_PREFIX}-${section.id}`}
              tabIndex={isActive ? 0 : -1}
              data-state={isActive ? 'active' : 'inactive'}
              data-variant={section.vip ? 'vip' : 'default'}
              data-section={section.id}
              className="license-nav-tab"
              onClick={() => activate(section.id)}
              onKeyDown={(event) => handleTabKeyDown(event, index)}
            >
              <span className="license-nav-icon" aria-hidden="true">
                <Icon className="h-[18px] w-[18px]" />
              </span>
              <span className="license-nav-copy">
                <span className="license-nav-label">{section.label}</span>
                <span className="license-nav-meta" aria-hidden="true">
                  <span className="license-nav-hint">{section.hint}</span>
                  {section.vip ? <span className="license-nav-vip-badge">VIP</span> : null}
                </span>
              </span>
            </button>
          )
        })}
      </div>

      {SECTIONS.map((section) => {
        const isActive = section.id === activeId

        return (
          <div
            key={section.id}
            role="tabpanel"
            id={`${PANEL_ID_PREFIX}-${section.id}`}
            aria-labelledby={`${TAB_ID_PREFIX}-${section.id}`}
            hidden={!isActive}
            className={isActive ? 'tab-enter mt-6' : 'mt-6'}
          >
            {section.panel}
          </div>
        )
      })}
    </div>
  )
}
