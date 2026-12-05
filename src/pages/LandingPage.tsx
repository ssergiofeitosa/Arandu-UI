import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, Loader2 } from 'lucide-react'
import { BookCover } from '@/components/BookCover'
import { Hero } from '@/components/Hero'
import { useApp } from '@/context/AppContext'
import { cn } from '@/lib/utils'
import { listPublicCatalogBooks, type PublicCatalogBook } from '@/services/acervoService'

const READING_RULES = [
  {
    title: 'Domínio público para baixar',
    description:
      'Baixe o arquivo em PDF ou EPUB para ler offline no celular com aplicativos gratuitos como ReadEra ou Google Play Livros.',
  },
  {
    title: 'Aluguel temporário no navegador',
    description:
      'Obras licenciadas abrem no leitor web do Arandu durante o período do empréstimo, sem instalar outros programas.',
  },
  {
    title: 'Uso interno da escola',
    description:
      'Acesso gratuito por matrícula para estudantes e professores do Colégio Estadual de Tempo Integral Paulo José de Oliveira.',
  },
]

export function LandingPage() {
  const { isAuthenticated } = useApp()
  const [books, setBooks] = useState<PublicCatalogBook[]>([])
  const [totalBooks, setTotalBooks] = useState(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    setLoading(true)

    listPublicCatalogBooks({ page: 1, pageSize: 12 })
      .then((res) => {
        if (!active) return
        setBooks(res.results)
        setTotalBooks(res.count)
      })
      .catch(() => {
        if (!active) return
        setBooks([])
        setTotalBooks(0)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  return (
    <>
      <Hero books={books} loading={loading} />

      {/* Seção 2: Trilho horizontal com obras reais cadastradas no acervo */}
      <section id="estante" className="bg-surface-secondary py-24 lg:py-32">
        <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-16">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="max-w-[24ch] text-[clamp(2rem,3vw,3.25rem)] font-bold leading-[1.05] tracking-[-0.04em] text-foreground [overflow-wrap:break-word]">
                Obras do acervo prontas para leitura.
              </h2>
              <p className="mt-4 max-w-[52ch] text-lg leading-relaxed text-[var(--color-ink-2)]">
                Títulos reais publicados pela biblioteca do colégio em EPUB e PDF para estudo no celular ou computador.
              </p>
            </div>

            {totalBooks > 0 && (
              <Link
                to={isAuthenticated ? '/catalogo' : '/login'}
                className="text-sm font-semibold text-foreground underline underline-offset-4 transition-colors hover:text-accent focus-visible:outline-focus"
              >
                Ver todas as {totalBooks} {totalBooks === 1 ? 'obra' : 'obras'}
              </Link>
            )}
          </div>

          {loading ? (
            <div className="mt-12 flex items-center justify-center gap-2.5 py-16 text-sm text-muted">
              <Loader2 className="h-5 w-5 animate-spin text-accent" aria-hidden="true" />
              Carregando estante do acervo...
            </div>
          ) : books.length === 0 ? (
            <div className="mt-12 rounded-lg border border-dashed border-border bg-background px-6 py-14 text-center">
              <BookOpen className="mx-auto h-8 w-8 text-muted" aria-hidden="true" />
              <p className="mt-3 text-base font-semibold text-foreground">
                Nenhuma obra disponível para exibição pública ainda.
              </p>
              <p className="mt-1 text-sm text-muted">
                Entre com sua matrícula para explorar ou cadastrar livros no acervo escolar.
              </p>
            </div>
          ) : (
            <ul
              tabIndex={0}
              aria-label="Estante de obras do acervo"
              className="ink-rail mt-12 pb-2 focus-visible:outline-focus"
            >
              {books.map((book) => {
                const isOpen = book.accessMode === 'public_domain'
                return (
                  <li key={book.id}>
                    <Link
                      to={isAuthenticated ? `/livros/${book.id}` : '/login'}
                      state={isAuthenticated ? undefined : { from: `/livros/${book.id}` }}
                      className="group block rounded-lg focus-visible:outline-focus"
                    >
                      <BookCover
                        title={book.title}
                        author={book.author}
                        coverUrl={book.coverUrl}
                        format={book.format}
                        tone={book.fallbackTone}
                        size="md"
                      />

                      <div className="mt-4 space-y-1.5">
                        {book.categories.length > 0 && (
                          <p className="truncate text-xs font-semibold text-accent">
                            {book.categories.join(' • ')}
                          </p>
                        )}
                        <h3 className="line-clamp-2 text-xl font-bold leading-snug text-foreground transition-colors group-hover:text-accent">
                          {book.title}
                        </h3>
                        <p className="truncate text-sm text-muted">
                          {book.author}, {book.year}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 pt-0.5">
                          <span className="font-mono text-[13px] text-muted">{book.format}</span>
                          <span
                            className={cn(
                              'inline-flex rounded-full px-2.5 py-0.5 text-[13px] font-semibold',
                              isOpen
                                ? 'bg-accent-soft text-accent-soft-ink'
                                : 'border border-border text-muted',
                            )}
                          >
                            {isOpen ? 'Domínio público' : 'Leitor web'}
                          </span>
                        </div>
                      </div>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </section>

      {/* Seção 3: Regras pautadas sobre papel liso */}
      <section id="como-ler" className="bg-background py-24 lg:py-36">
        <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-16">
          <h2 className="max-w-[26ch] text-[clamp(2rem,3vw,3.25rem)] font-bold leading-[1.05] tracking-[-0.04em] text-foreground [overflow-wrap:break-word]">
            Dois modos de leitura, uma matrícula.
          </h2>

          <div className="mt-12 border-t border-foreground">
            {READING_RULES.map((item) => (
              <div
                key={item.title}
                className="grid gap-4 border-b border-border py-7 md:grid-cols-12 md:items-baseline md:gap-8"
              >
                <h3 className="text-2xl font-bold leading-snug text-foreground md:col-span-5">
                  {item.title}
                </h3>
                <p className="max-w-[60ch] text-base leading-relaxed text-[var(--color-ink-2)] md:col-span-7">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  )
}
