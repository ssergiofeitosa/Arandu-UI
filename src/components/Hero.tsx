import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BookOpen, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'
import { useApp } from '@/context/AppContext'
import { cn } from '@/lib/utils'
import type { BookAccessMode } from '@/types/arandu'

interface FeaturedBook {
  id: string
  title: string
  author: string
  category: string
  format: 'PDF' | 'EPUB'
  accessMode: BookAccessMode
  year: number
  coverUrl: string
  excerpt: string
}

const FEATURED_BOOKS: FeaturedBook[] = [
  {
    id: 'dom-casmurro',
    title: 'Dom Casmurro',
    author: 'Machado de Assis',
    category: 'Literatura Brasileira',
    format: 'EPUB',
    accessMode: 'public_domain',
    year: 1899,
    coverUrl: '/covers/dom-casmurro.jpg',
    excerpt: 'Memórias de Bentinho e o enigma de Capitu em edição aberta para estudo.',
  },
  {
    id: 'quarto-de-despejo',
    title: 'Quarto de Despejo',
    author: 'Carolina Maria de Jesus',
    category: 'Literatura Brasileira',
    format: 'PDF',
    accessMode: 'temporary_loan',
    year: 1960,
    coverUrl: '/covers/quarto-de-despejo.jpg',
    excerpt: 'Diário real da favela do Canindé e repertório essencial para redação.',
  },
  {
    id: 'vidas-secas',
    title: 'Vidas Secas',
    author: 'Graciliano Ramos',
    category: 'Literatura Brasileira',
    format: 'EPUB',
    accessMode: 'temporary_loan',
    year: 1938,
    coverUrl: '/covers/vidas-secas.jpg',
    excerpt: 'A travessia de Fabiano, Sinhá Vitória e Baleia pelo sertão nordestino.',
  },
  {
    id: 'capitaes-da-areia',
    title: 'Capitães da Areia',
    author: 'Jorge Amado',
    category: 'Literatura Brasileira',
    format: 'PDF',
    accessMode: 'temporary_loan',
    year: 1937,
    coverUrl: '/covers/capitaes-da-areia.jpg',
    excerpt: 'Histórias de amizade e resistência juvenil nas ruas de Salvador.',
  },
  {
    id: 'o-cortico',
    title: 'O Cortiço',
    author: 'Aluísio Azevedo',
    category: 'Literatura Brasileira',
    format: 'EPUB',
    accessMode: 'public_domain',
    year: 1890,
    coverUrl: '/covers/o-cortico.jpg',
    excerpt: 'Retrato naturalista do Rio de Janeiro urbano no final do século XIX.',
  },
]

function getCircularOffset(index: number, activeIndex: number, total: number): number {
  let diff = index - activeIndex
  if (diff > total / 2) diff -= total
  if (diff < -total / 2) diff += total
  return diff
}

export function Hero() {
  const { isAuthenticated } = useApp()
  const navigate = useNavigate()
  const [activeIndex, setActiveIndex] = useState(0)
  const [isPaused, setIsPaused] = useState(false)
  const [isHovered, setIsHovered] = useState(false)
  const [isFocused, setIsFocused] = useState(false)
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false)
  const pointerStartXRef = useRef<number | null>(null)

  const total = FEATURED_BOOKS.length
  const activeBook = FEATURED_BOOKS[activeIndex]

  const goPrev = useCallback(() => {
    setActiveIndex((prev) => (prev === 0 ? total - 1 : prev - 1))
  }, [total])

  const goNext = useCallback(() => {
    setActiveIndex((prev) => (prev === total - 1 ? 0 : prev + 1))
  }, [total])

  const openBookOrLogin = (bookId: string) => {
    navigate(isAuthenticated ? `/livros/${bookId}` : '/login')
  }

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    setPrefersReducedMotion(mediaQuery.matches)
    const onChange = (event: MediaQueryListEvent) => setPrefersReducedMotion(event.matches)
    mediaQuery.addEventListener('change', onChange)
    return () => mediaQuery.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    if (isPaused || isHovered || isFocused || prefersReducedMotion) return
    const timer = window.setInterval(goNext, 5500)
    return () => window.clearInterval(timer)
  }, [goNext, isFocused, isHovered, isPaused, prefersReducedMotion])

  return (
    <section id="inicio" className="relative overflow-hidden bg-background text-foreground">
      <div className="mx-auto max-w-7xl px-5 pb-12 pt-7 sm:px-6 sm:pb-14 sm:pt-9 lg:px-10 lg:pb-16 lg:pt-11">
        <div className="grid items-start gap-10 lg:grid-cols-12 lg:gap-10">
          {/* Coluna esquerda: texto + KPIs */}
          <div className="min-w-0 lg:col-span-6 lg:pt-2">
            <h1 className="max-w-xl text-[clamp(2rem,4.3vw,3.4rem)] font-bold leading-[1.08] tracking-[-0.03em] text-foreground">
              Leitura gratuita e acessível para cada estudante da escola pública.
            </h1>

            <p className="mt-4 max-w-lg text-base leading-relaxed text-muted sm:text-lg">
              Empreste clássicos da literatura brasileira, apostilas e cadernos de revisão para o
              ENEM em PDF e EPUB — direto no celular ou no computador da escola.
            </p>

            <dl className="mt-8 grid grid-cols-2 gap-5 border-t border-separator pt-6 sm:grid-cols-4">
              <div>
                <dt className="text-xs font-medium text-muted">Obras digitais</dt>
                <dd className="mt-1 text-2xl font-bold tracking-tight text-foreground">+420</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted">Para estudantes</dt>
                <dd className="mt-1 text-2xl font-bold tracking-tight text-foreground">100%</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted">Leitura offline</dt>
                <dd className="mt-1 whitespace-nowrap text-2xl font-bold tracking-tight text-foreground">
                  PDF &amp; EPUB
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted">Leitura flexível</dt>
                <dd className="mt-1 whitespace-nowrap text-2xl font-bold tracking-tight text-foreground">
                  Online &amp; App
                </dd>
              </div>
            </dl>
          </div>

          {/* Coluna direita: Carrossel Coverflow de Destaques */}
          <div className="min-w-0 lg:col-span-6">
            <div
              role="region"
              aria-roledescription="carousel"
              aria-label="Destaques do acervo"
              tabIndex={0}
              onMouseEnter={() => setIsHovered(true)}
              onMouseLeave={() => setIsHovered(false)}
              onFocus={() => setIsFocused(true)}
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                  setIsFocused(false)
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowLeft') {
                  e.preventDefault()
                  goPrev()
                } else if (e.key === 'ArrowRight') {
                  e.preventDefault()
                  goNext()
                }
              }}
              className="rounded-xl border border-border bg-surface-secondary p-5 focus-visible:outline-focus sm:p-6"
            >
              {/* Cabeçalho do carrossel */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-brilliant-azure-600" aria-hidden="true" />
                  <span className="text-sm font-semibold text-foreground">
                    Destaques do acervo
                  </span>
                </div>

                <span className="text-xs font-semibold tabular-nums text-muted">
                  {String(activeIndex + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
                </span>
              </div>

              {/* Palco coverflow circular com swipe horizontal */}
              <div
                onPointerDown={(e) => {
                  pointerStartXRef.current = e.clientX
                }}
                onPointerUp={(e) => {
                  if (pointerStartXRef.current === null) return
                  const delta = e.clientX - pointerStartXRef.current
                  pointerStartXRef.current = null
                  if (Math.abs(delta) >= 36) {
                    if (delta < 0) goNext()
                    else goPrev()
                  }
                }}
                onPointerCancel={() => {
                  pointerStartXRef.current = null
                }}
                className="relative mt-4 flex h-[250px] touch-pan-y select-none items-center justify-center overflow-hidden sm:h-[280px]"
              >
                {FEATURED_BOOKS.map((book, idx) => {
                  const offset = getCircularOffset(idx, activeIndex, total)
                  const isCenter = offset === 0

                  let transformClass = 'translate-x-0 scale-100 rotate-0 opacity-100 z-30'
                  if (offset === -1) {
                    transformClass =
                      '-translate-x-[58%] sm:-translate-x-[66%] scale-[0.82] -rotate-3 opacity-80 hover:opacity-95 z-20'
                  } else if (offset === 1) {
                    transformClass =
                      'translate-x-[58%] sm:translate-x-[66%] scale-[0.82] rotate-3 opacity-80 hover:opacity-95 z-20'
                  } else if (offset <= -2) {
                    transformClass =
                      'hidden sm:block -translate-x-[112%] scale-[0.66] -rotate-6 opacity-35 z-10'
                  } else if (offset >= 2) {
                    transformClass =
                      'hidden sm:block translate-x-[112%] scale-[0.66] rotate-6 opacity-35 z-10'
                  }

                  return (
                    <button
                      key={book.id}
                      type="button"
                      onClick={() => {
                        if (isCenter) {
                          openBookOrLogin(book.id)
                        } else {
                          setActiveIndex(idx)
                        }
                      }}
                      aria-label={
                        isCenter ? `Abrir ${book.title}` : `Selecionar ${book.title}`
                      }
                      aria-current={isCenter ? 'true' : undefined}
                      className={cn(
                        'group absolute aspect-[2/3] w-[148px] overflow-hidden rounded-md border bg-surface transition-all duration-500 ease-out focus-visible:outline-focus motion-reduce:transition-none sm:w-[168px]',
                        isCenter
                          ? 'border-shadow-grey/40 shadow-[0_22px_38px_-14px_rgba(45,42,50,0.42),0_8px_16px_-8px_rgba(45,42,50,0.22)] hover:-translate-y-1'
                          : 'border-border shadow-md',
                        transformClass,
                      )}
                    >
                      <img
                        src={book.coverUrl}
                        alt={`Capa de ${book.title}`}
                        draggable={false}
                        className="h-full w-full object-cover"
                      />
                      {/* Efeito sutil de lombada física na capa ativa */}
                      {isCenter && (
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-y-0 left-0 w-3 bg-gradient-to-r from-black/25 via-white/20 to-transparent"
                        />
                      )}
                    </button>
                  )
                })}
              </div>

              {/* Informações editoriais da obra ativa */}
              <div className="mt-3 text-center">
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <span className="rounded-xs border border-border bg-surface px-2 py-0.5 text-[11px] font-bold text-foreground">
                    {activeBook.format}
                  </span>
                  <span
                    className={cn(
                      'rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                      activeBook.accessMode === 'public_domain'
                        ? 'bg-light-green/70 text-shadow-grey'
                        : 'bg-brilliant-azure-50 text-brilliant-azure-800',
                    )}
                  >
                    {activeBook.accessMode === 'public_domain' ? 'Domínio público' : 'Leitor web'}
                  </span>
                  <span className="text-xs font-medium text-muted">{activeBook.category}</span>
                </div>

                <button
                  type="button"
                  onClick={() => openBookOrLogin(activeBook.id)}
                  className="mt-2 inline-block text-xl font-bold tracking-tight text-foreground transition-colors hover:text-brilliant-azure-700 focus-visible:outline-focus sm:text-2xl"
                >
                  {activeBook.title}
                </button>
                <p className="text-sm font-medium text-muted">
                  {activeBook.author} • {activeBook.year}
                </p>
                <p className="mx-auto mt-1.5 line-clamp-2 max-w-md text-xs leading-relaxed text-muted">
                  {activeBook.excerpt}
                </p>
              </div>

              {/* Controles inferiores: pílulas de progresso + pause/play + setas */}
              <div className="mt-5 flex items-center justify-between gap-3 border-t border-separator pt-4">
                <div
                  role="group"
                  aria-label="Indicadores dos destaques"
                  className="flex items-center gap-1"
                >
                  {FEATURED_BOOKS.map((book, idx) => {
                    const active = idx === activeIndex
                    return (
                      <button
                        key={book.id}
                        type="button"
                        onClick={() => setActiveIndex(idx)}
                        aria-label={`Ir para ${book.title}`}
                        aria-pressed={active}
                        className="inline-flex h-6 items-center px-1 focus-visible:outline-focus"
                      >
                        <span
                          className={cn(
                            'block h-2 rounded-full transition-all duration-300',
                            active ? 'w-7 bg-shadow-grey' : 'w-2 bg-border hover:bg-muted',
                          )}
                        />
                      </button>
                    )
                  })}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setIsPaused((prev) => !prev)}
                    aria-label={isPaused ? 'Retomar rotação automática' : 'Pausar rotação automática'}
                    aria-pressed={isPaused}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-surface text-foreground transition-colors duration-150 hover:bg-default focus-visible:outline-focus"
                  >
                    {isPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={goPrev}
                    aria-label="Livro anterior"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-surface text-foreground transition-colors duration-150 hover:bg-default focus-visible:outline-focus"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={goNext}
                    aria-label="Próximo livro"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-surface text-foreground transition-colors duration-150 hover:bg-default focus-visible:outline-focus"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
