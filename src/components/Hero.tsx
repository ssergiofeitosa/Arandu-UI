import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BookOpen, Loader2, Search } from 'lucide-react'
import { BookCover } from '@/components/BookCover'
import { useApp } from '@/context/AppContext'
import { cn } from '@/lib/utils'
import type { PublicCatalogBook } from '@/services/acervoService'

interface HeroProps {
  books: PublicCatalogBook[]
  loading?: boolean
}

export function Hero({ books, loading = false }: HeroProps) {
  const { isAuthenticated } = useApp()
  const navigate = useNavigate()
  const [filter, setFilter] = useState('')
  const [activeId, setActiveId] = useState<string>('')

  const featuredBooks = useMemo(() => books.slice(0, 6), [books])

  const filteredBooks = useMemo(() => {
    const q = filter.trim().toLowerCase()
    if (!q) return featuredBooks
    return books
      .filter(
        (book) =>
          book.title.toLowerCase().includes(q) ||
          book.author.toLowerCase().includes(q) ||
          book.format.toLowerCase().includes(q) ||
          book.categories.some((cat) => cat.toLowerCase().includes(q)),
      )
      .slice(0, 6)
  }, [books, featuredBooks, filter])

  const activeBook =
    filteredBooks.find((book) => book.id === activeId) ??
    filteredBooks[0] ??
    featuredBooks[0] ??
    null

  const openBookOrLogin = (bookId: string) => {
    if (isAuthenticated) {
      navigate(`/livros/${bookId}`)
    } else {
      navigate('/login', { state: { from: `/livros/${bookId}` } })
    }
  }

  return (
    <section id="inicio" className="bg-background text-foreground">
      <div className="mx-auto flex min-h-[calc(100dvh-65px)] max-w-[1440px] items-center px-5 py-10 sm:px-8 lg:px-16 lg:py-12">
        <div className="grid w-full items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Coluna esquerda (1-5): Tese e ações primárias */}
          <div className="min-w-0 lg:col-span-5">
            <h1 className="max-w-[16ch] text-[clamp(2.5rem,4.3vw,4rem)] font-bold leading-[1.02] tracking-[-0.04em] text-foreground [overflow-wrap:break-word]">
              Livros da escola no seu bolso.
            </h1>

            <p className="mt-5 max-w-[38ch] text-[clamp(1.0625rem,1.25vw,1.25rem)] leading-[1.5] text-[var(--color-ink-2)]">
              Acervo digital gratuito para estudantes e professores do Colégio Estadual Paulo José de Oliveira.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                to={isAuthenticated ? '/catalogo' : '/login'}
                className="inline-flex min-h-[48px] items-center justify-center whitespace-nowrap rounded-field border border-foreground bg-foreground px-6 text-base font-semibold text-background transition-colors duration-200 hover:bg-[var(--color-ink-2)] active:translate-y-px focus-visible:outline-focus"
              >
                {isAuthenticated ? 'Abrir catálogo' : 'Entrar com matrícula'}
              </Link>
              <a
                href="#estante"
                className="inline-flex min-h-[48px] items-center justify-center whitespace-nowrap rounded-field border border-border bg-surface-secondary px-5 text-base font-semibold text-foreground transition-colors duration-200 hover:bg-surface-tertiary active:translate-y-px focus-visible:outline-focus"
              >
                Ver estante
              </a>
            </div>
          </div>

          {/* Coluna direita (6-12): Índice vivo em linha + capa em destaque do acervo real */}
          <div className="min-w-0 lg:col-span-7">
            <div>
              <label htmlFor="hero-shelf-filter" className="block text-sm font-semibold text-foreground">
                Filtrar acervo em destaque
              </label>
              <div className="relative mt-2">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                  aria-hidden="true"
                />
                <input
                  id="hero-shelf-filter"
                  type="search"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                  disabled={loading && books.length === 0}
                  placeholder="Buscar por título, autor, gênero ou formato..."
                  className="h-12 w-full rounded-field border border-muted bg-background pl-10 pr-4 text-base text-foreground placeholder:text-muted focus-visible:outline-focus disabled:opacity-60"
                />
              </div>
            </div>

            {loading && books.length === 0 ? (
              <div className="mt-6 flex min-h-[300px] items-center justify-center gap-2.5 rounded-lg border border-border bg-surface-secondary p-8 text-sm text-muted">
                <Loader2 className="h-5 w-5 animate-spin text-accent" aria-hidden="true" />
                Carregando obras reais do acervo...
              </div>
            ) : !activeBook ? (
              <div className="mt-6 flex min-h-[260px] flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border bg-surface-secondary p-8 text-center">
                <BookOpen className="h-8 w-8 text-muted" aria-hidden="true" />
                <p className="text-base font-semibold text-foreground">
                  Acervo em preparação
                </p>
                <p className="max-w-[42ch] text-sm text-muted">
                  Assim que as obras forem publicadas no painel da biblioteca, elas aparecerão aqui automaticamente.
                </p>
              </div>
            ) : (
              <div className="mt-6 grid items-start gap-6 sm:grid-cols-[minmax(0,220px)_minmax(0,1fr)]">
                {/* Capa ativa em destaque */}
                <figure className="m-0">
                  <button
                    type="button"
                    onClick={() => openBookOrLogin(activeBook.id)}
                    aria-label={`Abrir ${activeBook.title}`}
                    className="group block w-full max-w-[220px] rounded-lg text-left transition-transform duration-150 active:translate-y-px focus-visible:outline-focus"
                  >
                    <BookCover
                      title={activeBook.title}
                      author={activeBook.author}
                      coverUrl={activeBook.coverUrl}
                      format={activeBook.format}
                      tone={activeBook.fallbackTone}
                      size="md"
                    />
                  </button>

                  <figcaption className="mt-3 space-y-1.5">
                    <button
                      type="button"
                      onClick={() => openBookOrLogin(activeBook.id)}
                      className="block text-left text-base font-bold leading-snug text-foreground transition-colors hover:text-accent focus-visible:outline-focus"
                    >
                      {activeBook.title}
                    </button>
                    <p className="text-sm text-[var(--color-ink-2)]">
                      {activeBook.author}, {activeBook.year}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={cn(
                          'inline-flex items-center rounded-full px-3 py-1 text-[13px] font-semibold',
                          activeBook.accessMode === 'public_domain'
                            ? 'bg-accent-soft text-accent-soft-ink'
                            : 'border border-border text-muted',
                        )}
                      >
                        {activeBook.accessMode === 'public_domain' ? 'Domínio público' : 'Leitor web'}
                      </span>
                    </div>
                  </figcaption>
                </figure>

                {/* Lista pautada ao estilo Ink */}
                <div className="min-w-0">
                  <div className="border-t border-foreground">
                    {filteredBooks.length === 0 ? (
                      <div className="border-b border-border py-6">
                        <p className="text-sm text-[var(--color-ink-2)]">
                          Nenhuma obra encontrada para essa busca.
                        </p>
                        <button
                          type="button"
                          onClick={() => setFilter('')}
                          className="mt-2 text-sm font-semibold text-foreground underline underline-offset-4 transition-colors hover:text-accent focus-visible:outline-focus"
                        >
                          Limpar filtro
                        </button>
                      </div>
                    ) : (
                      filteredBooks.map((book) => {
                        const isActive = book.id === activeBook.id
                        const isOpen = book.accessMode === 'public_domain'

                        return (
                          <div key={book.id} className="border-b border-border">
                            <button
                              type="button"
                              onClick={() => setActiveId(book.id)}
                              aria-pressed={isActive}
                              className={cn(
                                'flex min-h-[52px] w-full items-center justify-between gap-3 px-2 py-2.5 text-left transition-colors duration-150 focus-visible:outline-focus',
                                isActive ? 'bg-surface-secondary' : 'hover:bg-surface-secondary',
                              )}
                            >
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-base font-semibold text-foreground">
                                  {book.title}
                                </span>
                                <span className="block truncate text-sm text-muted">
                                  {book.author}, {book.year}
                                </span>
                              </span>

                              <span className="flex shrink-0 items-center gap-2">
                                <span className="font-mono text-[13px] text-muted">{book.format}</span>
                                <span
                                  className={cn(
                                    'inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-[13px] font-semibold',
                                    isOpen
                                      ? 'bg-accent-soft text-accent-soft-ink'
                                      : 'border border-border text-muted',
                                  )}
                                >
                                  {isOpen ? 'Livre' : 'Web'}
                                </span>
                              </span>
                            </button>
                          </div>
                        )
                      })
                    )}
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => openBookOrLogin(activeBook.id)}
                      className="whitespace-nowrap text-sm font-semibold text-foreground underline underline-offset-4 transition-colors hover:text-accent active:translate-y-px focus-visible:outline-focus"
                    >
                      Abrir {activeBook.title}
                    </button>
                    <span className="text-sm text-muted">
                      {filteredBooks.length} de {books.length}{' '}
                      {books.length === 1 ? 'obra no acervo' : 'obras no acervo'}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
