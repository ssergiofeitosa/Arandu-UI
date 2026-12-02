import { Link } from 'react-router-dom'
import { FEATURED_BOOKS, Hero } from '@/components/Hero'
import { useApp } from '@/context/AppContext'
import { cn } from '@/lib/utils'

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

  return (
    <>
      <Hero />

      {/* Seção 2: Trilho horizontal com as cinco capas reais */}
      <section id="estante" className="bg-surface-secondary py-24 lg:py-32">
        <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-16">
          <h2 className="max-w-[24ch] text-[clamp(2rem,3vw,3.25rem)] font-bold leading-[1.05] tracking-[-0.04em] text-foreground [overflow-wrap:break-word]">
            Cinco clássicos prontos para leitura.
          </h2>
          <p className="mt-4 max-w-[52ch] text-lg leading-relaxed text-[var(--color-ink-2)]">
            Edições selecionadas pelo colégio em EPUB e PDF para estudo no celular ou computador.
          </p>

          <ul
            tabIndex={0}
            aria-label="Estante de obras em destaque"
            className="ink-rail mt-12 pb-2 focus-visible:outline-focus"
          >
            {FEATURED_BOOKS.map((book, idx) => {
              const isOpen = book.accessMode === 'public_domain'
              return (
                <li key={book.id}>
                  <Link
                    to={isAuthenticated ? `/livros/${book.id}` : '/login'}
                    className="group block rounded-lg focus-visible:outline-focus"
                  >
                    <div className="aspect-[2/3] w-full overflow-hidden rounded-lg bg-background outline outline-1 -outline-offset-1 outline-border">
                      <img
                        src={book.coverUrl}
                        alt={`Capa de ${book.title}`}
                        width={400}
                        height={600}
                        loading={idx === 0 ? 'eager' : 'lazy'}
                        className="h-full w-full object-cover"
                      />
                    </div>

                    <div className="mt-4 space-y-1.5">
                      <h3 className="text-xl font-bold leading-snug text-foreground transition-colors group-hover:text-accent">
                        {book.title}
                      </h3>
                      <p className="text-sm text-muted">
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
