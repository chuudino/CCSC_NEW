import SeedPublication, { EntryGuide, seedIssuePath, seedSearchEntries } from './SeedPublication'
import articleGuides from './data/article-guides.json'
import ContentManager, { ManagedArticle, ManagedPage, activityLabel, activityPath, usePublishedContent } from './ContentManager'
import InstallPrompt from './InstallPrompt'
import PwaRefresh from './PwaRefresh'
import { isInstalledWindow, mobilePlatform } from './pwa'
import { FormEvent, ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Cross,
  ExternalLink,
  Feather,
  Globe2,
  HeartHandshake,
  Mail,
  MapPin,
  Menu,
  Phone,
  PlayCircle,
  Quote,
  RotateCw,
  Search,
  Sparkles,
  Users,
  X,
} from 'lucide-react'
import {
  Link,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom'
import {
  articles,
  aboutContent,
  contentSource,
  groups,
  principles,
  publications,
  timeline,
  wellspringDriveFolderId,
  wellspringIssues,
  latestWellspringIssue,
  wellspringIssuePath,
  type Publication,
} from './data/site'

const navItems = [
  { label: '關於我們', to: '/about' },
  { label: '活動與分會', to: '/activities' },
  { label: '行事曆', to: '/calendar' },
  { label: '小會刊物', to: '/publications' },
  { label: '文化福傳', to: '/culture' },
  { label: '默觀祈禱', to: '/prayer' },
]

const taipeiToday = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Taipei' }).format(new Date())

function OfficialSource({ url, label = '閱讀原官網完整內容' }: { url?: string; label?: string }) {
  return url ? <a className="text-link official-source" href={url} target="_blank" rel="noreferrer">{label} <ExternalLink size={15} /></a> : null
}

function formatDate(date: string, withYear = true) {
  const parsed = new Date(`${date}T12:00:00`)
  if (Number.isNaN(parsed.getTime())) return date
  return new Intl.DateTimeFormat('zh-TW', {
    year: withYear ? 'numeric' : undefined,
    month: 'long',
    day: 'numeric',
    weekday: 'short',
  }).format(parsed)
}

function SacredMark({ compact = false }: { compact?: boolean }) {
  return (
    <img
      className={compact ? 'sacred-mark sacred-mark--compact' : 'sacred-mark'}
      src="/ccsc-mark.svg"
      width={108}
      height={108}
      alt={compact ? '' : '小會識別標誌'}
    />
  )
}

const siteTitle = '天主教中華基督神修小會'

function Layout({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const main = useRef<HTMLElement>(null)
  const previousPath = useRef(pathname)

  useEffect(() => {
    const content = main.current
    if (!content) return

    const changed = previousPath.current !== pathname
    previousPath.current = pathname
    if (changed) window.scrollTo({ top: 0, behavior: 'instant' })

    const initialHeading = content.querySelector('h1')
    let moveFocus = changed && !initialHeading
    const focusHeading = (heading: HTMLHeadingElement) => {
      heading.tabIndex = -1
      heading.focus({ preventScroll: true })
    }
    if (changed) {
      if (initialHeading) focusHeading(initialHeading)
      else content.focus({ preventScroll: true })
    }
    const updatePage = () => {
      const heading = content.querySelector('h1')
      document.title = pathname === '/' ? `${siteTitle}｜小會` : `${heading?.textContent?.trim() || '載入中'}｜${siteTitle}`
      if (!heading || !moveFocus) return
      if (document.activeElement === content || document.activeElement === document.body) focusHeading(heading)
      moveFocus = false
    }

    updatePage()
    const observer = new MutationObserver(updatePage)
    observer.observe(content, { childList: true, subtree: true, characterData: true })
    return () => observer.disconnect()
  }, [pathname])

  return <>
    <a className="skip-link" href="#main-content" onClick={(event) => {
      event.preventDefault()
      main.current?.focus({ preventScroll: true })
      main.current?.scrollIntoView({ behavior: 'instant' })
    }}>跳到主要內容</a>
    <Header />
    <main ref={main} id="main-content" tabIndex={-1}>{children}</main>
    <Footer />
  </>
}

function SearchBox({ onSubmit }: { onSubmit?: () => void }) {
  const navigate = useNavigate()
  const [value, setValue] = useState('')

  function submit(event: FormEvent) {
    event.preventDefault()
    const query = value.trim()
    navigate(query ? `/search?q=${encodeURIComponent(query)}` : '/search')
    onSubmit?.()
  }

  return (
    <form className="search-box" role="search" onSubmit={submit}>
      <Search size={18} aria-hidden="true" />
      <label className="sr-only" htmlFor="site-search">搜尋網站內容</label>
      <input
        id="site-search"
        type="search"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="搜尋活動、文章、刊物…"
      />
      <button type="submit">搜尋</button>
    </form>
  )
}

function Header() {
  const [open, setOpen] = useState(false)
  const menuButton = useRef<HTMLButtonElement>(null)
  const { key, pathname } = useLocation()
  const navigate = useNavigate()
  const canRefresh = mobilePlatform() === 'ios' && isInstalledWindow() && !/^\/admin(?:\/|$)/i.test(pathname)
  // BrowserRouter starts each new site visit at index 0, even with an external page behind it.
  const canGoBack = window.history.state?.idx > 0

  useEffect(() => setOpen(false), [pathname])

  return (
    <>
      <div className="utility-bar">
        <div className="shell utility-bar__inner">
          <span>天主教中華基督神修小會</span>
          <div>
            <a href="tel:+886225230538"><Phone size={13} /> (02) 2523-0538</a>
            <a href="mailto:ccscasso@gmail.com"><Mail size={13} /> ccscasso@gmail.com</a>
          </div>
        </div>
      </div>
      <header className="site-header" onKeyDown={(event) => {
        if (event.key !== 'Escape' || !open) return
        event.preventDefault()
        setOpen(false)
        menuButton.current?.focus()
      }}>
        <div className="shell site-header__inner">
          {canGoBack ? (
            <button type="button" className="mobile-page-back" aria-label="返回上一頁" onClick={() => {
              setOpen(false)
              navigate(-1)
            }}><ChevronLeft size={16} aria-hidden="true" />上一頁</button>
          ) : pathname !== '/' && (
            <Link className="mobile-page-back" to="/" replace>回到首頁</Link>
          )}
          <Link className="brand" to="/" aria-label={`${siteTitle}首頁`}>
            <SacredMark compact />
            <span>
              <strong className="brand__full-name">{siteTitle}</strong>
              <strong className="brand__mobile-name">神修小會</strong>
              <small>Chinese Christian Spirit Community</small>
            </span>
          </Link>
          <nav className="desktop-nav" aria-label="主要導覽">
            {navItems.map((item) => (
              <NavLink key={item.to} to={item.to} className={({ isActive }) => isActive ? 'active' : ''}>
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="header-actions">
            {canRefresh && (
              <button type="button" className="icon-button pwa-refresh-desktop" aria-label="重新整理" onClick={() => window.location.reload()}>
                <RotateCw size={18} aria-hidden="true" />
              </button>
            )}
            <Link className="icon-button" to="/search" aria-label="搜尋"><Search size={20} /></Link>
            <button ref={menuButton} type="button" className="menu-button" aria-label={open ? '關閉選單' : '開啟選單'} aria-expanded={open} aria-controls="mobile-navigation" onClick={() => setOpen(value => !value)}>
              {open ? <X /> : <Menu />}
            </button>
          </div>
        </div>
          <div id="mobile-navigation" className="mobile-panel" hidden={!open}>
            <div className="shell">
              <SearchBox onSubmit={() => {
                setOpen(false)
                if (pathname === '/search') document.getElementById('search-query')?.focus()
              }} />
              {canRefresh && (
                <button type="button" className="button button--ghost pwa-refresh-menu" onClick={() => window.location.reload()}>
                  <RotateCw size={18} aria-hidden="true" /> 重新整理
                </button>
              )}
              <nav aria-label="行動版導覽">
                {navItems.map((item) => <NavLink key={item.to} to={item.to} onClick={() => {
                  if (pathname === item.to) {
                    setOpen(false)
                    menuButton.current?.focus()
                  }
                }}>{item.label}<ChevronRight size={17} aria-hidden="true" /></NavLink>)}
              </nav>
            </div>
          </div>
        {canRefresh && !open && <PwaRefresh key={key} />}
      </header>
    </>
  )
}

function Footer() {
  return (
    <footer className="footer">
      <div className="shell footer__grid">
        <div className="footer__brand">
          <SacredMark compact />
          <div><strong>天主教中華基督神修小會</strong><p>在基督的愛內，共同成長</p></div>
        </div>
        <div>
          <h2>聯絡我們</h2>
          <p><MapPin size={16} /> 台北市中山區林森北路 73 號 2 樓</p>
          <p><Phone size={16} /> <a href="tel:+886225230538">(02) 2523-0538</a></p>
          <p><Mail size={16} /> <a href="mailto:ccscasso@gmail.com">ccscasso@gmail.com</a></p>
        </div>
        <div>
          <h2>快速前往</h2>
          <Link to="/calendar">年度活動計劃</Link><Link to="/records">活動記錄</Link><a href="/admin">內容管理</a>
          <Link to="/publications">心泉與芥子</Link>
          <Link to="/search">全站搜尋</Link>
        </div>
        <div>
          <h2>各地分會</h2>
          {groups.slice(0, 5).map((group) => <Link key={group.slug} to={`/groups/${group.slug}`}>{group.name}</Link>)}
        </div>
      </div>
      <div className="shell footer__bottom">
        <span>© 2026 天主教中華基督神修小會</span>
        <div className="footer__actions">
          <InstallPrompt />
          <a href="https://ccsc.org.tw/" target="_blank" rel="noreferrer">舊版官網 <ExternalLink size={13} /></a>
        </div>
      </div>
    </footer>
  )
}

function SectionHeading({ eyebrow, title, text, action }: { eyebrow: string; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="section-heading">
      <div><span className="eyebrow">{eyebrow}</span><h2>{title}</h2>{text && <p>{text}</p>}</div>
      {action}
    </div>
  )
}

function PageHero({ eyebrow, title, text, icon }: { eyebrow: string; title: string; text: string; icon?: ReactNode }) {
  return (
    <section className="page-hero">
      <div className="shell page-hero__inner">
        <div><span className="eyebrow eyebrow--light">{eyebrow}</span><h1>{title}</h1><p>{text}</p></div>
        <div className="page-hero__icon">{icon ?? <SacredMark />}</div>
      </div>
    </section>
  )
}

function HomePage() {
  return (
    <>
      <section className="hero">
        <div className="shell hero__grid">
          <div className="hero__copy">
            <span className="eyebrow"><Sparkles size={15} /> 一個在愛內彼此扶持的家</span>
            <h1>在基督的愛內，<br /><em>共同成長。</em></h1>
            <p>我們是一群在日常生活中尋找天主的人。以中華文化的深度、福音的喜樂，彼此偕行，也走向世界。</p>
            <div className="button-row">
              <Link className="button button--primary" to="/about">認識小會 <ArrowRight size={18} /></Link>
              <Link className="button button--ghost" to="/activities">查看近期活動</Link>
            </div>
            <div className="hero__facts">
              <div><strong>1962</strong><span>在台北相聚啟程</span></div>
              <div><strong>5</strong><span>海內外分會</span></div>
              <div><strong>愛・自由・喜樂</strong><span>共同的靈修精神</span></div>
            </div>
          </div>
          <div className="hero-art" aria-label="象徵天主聖三與團體共融的圖像">
            <div className="hero-art__halo" />
            <div className="hero-art__mark"><SacredMark /></div>
            <blockquote><Quote size={22} /><p>愛是含忍的，愛是慈祥的……愛永存不朽。</p><cite>格林多前書 13:4, 8</cite></blockquote>
            <div className="hero-art__note"><Cross size={18} /><span>奉獻所有<br />神化一切</span></div>
          </div>
        </div>
        <div className="hero__scroll"><span>向下認識我們</span><i /></div>
      </section>

      <ManagedPage kind="upcoming" compact />

      <section className="section mission-section">
        <div className="shell mission-grid">
          <div className="mission-intro">
            <span className="eyebrow eyebrow--light">我們相信</span>
            <h2>信仰，發生在<br />每一個真實日常。</h2>
            <p>小會不是遠離世界的生活，而是在家庭、工作與社會中，讓基督藉著我們的口、心和手愛人助人。</p>
            <Link className="button button--cream" to="/about">閱讀宗旨與精神 <ArrowRight size={18} /></Link>
          </div>
          <div className="principle-list">
            {principles.map((principle, index) => (
              <div key={principle.title}><span>0{index + 1}</span><h3>{principle.title}</h3><p>{principle.text}</p></div>
            ))}
          </div>
        </div>
      </section>

      <ManagedPage kind="record" compact />
      <ManagedPage kind="notice" compact />

      <section className="section publication-band">
        <div className="shell publication-band__grid">
          <div>
            <span className="eyebrow">小會刊物</span>
            <h2>文字，是相遇之後<br />留下的一眼清泉。</h2>
            <p>《心泉》記錄靈修與生命分享，《芥子》展開神學思想與文化省思。</p>
            <Link className="text-link" to="/publications">走進閱讀室 <ArrowRight size={16} /></Link>
          </div>
          <div className="publication-covers">
            {publications.slice(0, 2).map((publication) => (
              <Link className={`mini-cover mini-cover--${publication.accent}`} to={publication.series === '芥子' ? seedIssuePath(publication.slug) : wellspringIssuePath(latestWellspringIssue.issue)} key={publication.slug}>
                <span>{publication.series}</span><i /><strong>{publication.issue}</strong>{publication.date && <small>{publication.date}</small>}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section section--paper">
        <div className="shell">
          <SectionHeading eyebrow="遍及各地" title="同一份精神，多樣的團體生活" text="從台灣到北美，透過實體與線上相聚，讓距離不阻隔共融。" />
          <div className="group-ribbon">
            {groups.slice(0, 5).map((group) => <Link key={group.slug} to={`/groups/${group.slug}`}><Globe2 /><span><strong>{group.name}</strong><small>{group.location}</small></span><ChevronRight /></Link>)}
          </div>
        </div>
      </section>
    </>
  )
}

function AboutPage() {
  return (
    <>
      <PageHero eyebrow="關於小會" title="一個以基督愛為中心的大家庭" text="在中華文化中尋求靈修成長，彼此扶持，並在各自的生活崗位上成為愛的見證。" icon={<HeartHandshake />} />
      <section className="section section--paper">
        <div className="shell readable-grid">
          <aside><span className="eyebrow">小會是什麼？</span><h2>不是離開生活，<br />而是更深地進入生活。</h2></aside>
          <div className="prose lead-prose">
            <p>小會是一個以基督愛為中心的大家庭。每位成員在團體中陶成為具有獨立健全人格及深厚內修基礎的成熟教友，並以學習、進取的態度，回應時代的變化。</p>
            <p>會員以不同的生活方式奉獻自己：有人在婚姻與家庭中成全生命，有人選擇獨身或修會生活。無論身在何處，都在各自崗位默默耕耘，使社會更臻完善。</p>
            <blockquote>讓天主藉著我們進入世界；讓基督藉著我們的口、我們的心和我們的手，愛人助人。</blockquote>
            <p>我們珍視中華文化的優長，也向世界其他文化學習，盼望東西文化在基督內相遇，使華夏精神在福音中發揚。</p>
          </div>
        </div>
      </section>
      <section className="section values-section">
        <div className="shell">
          <SectionHeading eyebrow="宗旨與精神" title="繼續基督對中華的使命" text="在生活中成全自己，在教會內團結，以完成共同使命。" />
            <div className="purpose-grid">{aboutContent.mission.map((mission, index) => <article key={mission}><span>{String(index + 1).padStart(2, '0')}</span><h3>{mission}</h3></article>)}</div>
            <p className="source-note">我們的精神是基督的精神——愛；生活態度是{aboutContent.attitudes.join('、')}。</p>
            <OfficialSource url="https://ccsc.org.tw/?page_id=50002" label="閱讀宗旨精神原文" />
        </div>
      </section>
      <section className="section section--paper">
        <div className="shell">
          <SectionHeading eyebrow="歷史沿革" title="六十多年，一條持續展開的路" text="從五位教友的神修小組，走向跨地域、跨世代的信仰家庭。" />
          <div className="timeline">
              {timeline.map(([year, item], index) => <div key={`${year}-${index}`}><time>{year}</time><i /><p>{item}</p></div>)}
          </div>
            <div className="source-links">{aboutContent.sources.map((source) => <OfficialSource key={source.url} url={source.url} label={`閱讀${source.label}原文`} />)}</div>
        </div>
      </section>
    </>
  )
}

function ActivitiesPage() { return <ManagedPage kind="upcoming" /> }

function GroupPage() {
  const { slug } = useParams()
  const group = groups.find((item) => item.slug === slug)
  const { items } = usePublishedContent()
  if (!group) return <NotFound />
  const groupEvents = items.filter(x => x.kind === 'plan' && x.groupIds.includes(group.slug) && (x.endDate || x.date) >= taipeiToday()).sort((a, b) => a.date.localeCompare(b.date))
  return (
    <>
      <PageHero eyebrow="Local Community" title={group.name} text={group.description} icon={<Globe2 />} />
      <section className="section section--paper"><div className="shell group-detail-grid">
        <div><span className="eyebrow">團體節奏</span><h2>{group.rhythm}</h2><p className="large-copy">我們在固定相聚中祈禱、學習與分享生命，也透過服務與文化活動，將信仰帶進真實世界。</p><div className="contact-strip"><MapPin /><span><strong>聚會地區</strong>{group.location}</span></div></div>
        <div className="upcoming-panel"><h2>年度活動計劃</h2>{groupEvents.length ? groupEvents.map((event) => <div key={event.id}><time>{formatDate(event.date, false)}</time><strong>{event.title}</strong><span>{event.location}</span></div>) : <p>最新聚會資訊整理中，歡迎聯絡總會。</p>}<Link className="button button--primary" to={`/calendar?group=${group.slug}`}>完整行事曆 <ArrowRight size={17} /></Link></div>
      </div></section>
      <ManagedPage kind="record" groupId={group.slug} compact />
      <ManagedPage kind="notice" groupId={group.slug} compact />
    </>
  )
}

function CalendarPage() { return <ManagedPage kind="plan" /> }

function PublicationCard({ publication }: { publication: Publication }) {
  const isWellspring = publication.series === '心泉'
  return <article className={`library-item library-item--${publication.accent}`}>
    <div className="book-cover" aria-hidden="true"><span>小會</span><strong>{publication.series}</strong><i /><small>{publication.issue}</small></div>
    <div>
      <span className="tag">{publication.series}</span><h2>{publication.issue}</h2>
      {publication.date && <time dateTime={publication.date}>{publication.date}</time>}
      <p>{publication.description}</p>
      <Link className="text-link" to={isWellspring ? wellspringIssuePath(latestWellspringIssue.issue) : seedIssuePath(publication.slug)}>
        {isWellspring ? '閱讀《心泉》歷期 PDF' : `閱讀《芥子》${publication.issue}目錄與文章`} <ArrowRight size={15} aria-hidden="true" />
      </Link>
    </div>
  </article>
}

function PublicationsPage() {
  const [latestSeed, ...olderSeeds] = publications.filter(publication => publication.series === '芥子')
  const featured = publications.filter(publication => publication.series === '心泉' || publication === latestSeed)
  return (
    <>
      <PageHero eyebrow="Publications" title="心泉與芥子" text="保存團體的共同記憶，也讓靈修經驗、神學思想與文化省思持續流動。" icon={<BookOpen />} />
      <section className="section section--paper"><div className="shell">
        <div className="publication-intro"><div><span className="eyebrow">閱讀室</span><h2>一篇文章，一段偕行的路</h2></div><p>《心泉》是小會的生命記錄與靈修分享；《芥子》由北美分會持續耕耘，讓微小的信仰種子在文化中生長。</p></div>
        <div className="library-grid">{featured.map(publication => <PublicationCard key={publication.slug} publication={publication} />)}</div>
        {!!olderSeeds.length && <details className="publication-archive">
          <summary>《芥子》歷期刊物（{olderSeeds.length} 期）</summary>
          <ul>{olderSeeds.map(publication => <li key={publication.slug}>
            <Link to={seedIssuePath(publication.slug)}>《芥子》{publication.issue}</Link>
            {publication.date && <time dateTime={publication.date}>{publication.date}</time>}
          </li>)}</ul>
        </details>}
      </div></section>
    </>
  )
}

function WellspringPage() {
  const [params, setParams] = useSearchParams()
  const requestedIssue = params.get('issue')
  const matchingIssue = wellspringIssues.find(({ issue }) => String(issue) === requestedIssue)
  const selected = matchingIssue ?? latestWellspringIssue
  const folderUrl = `https://drive.google.com/drive/folders/${wellspringDriveFolderId}`
  const fileUrl = `https://drive.google.com/file/d/${selected.fileId}`

  return (
    <>
      <PageHero eyebrow="Wellspring" title="《心泉》歷期 PDF" text="閱讀小會的靈修、信仰與生命分享。" icon={<BookOpen />} />
      <section className="section section--paper"><div className="shell">
        <div className="wellspring-reader">
          <h2>選擇期數</h2>
          <label htmlFor="wellspring-issue">《心泉》期數</label>
          <select id="wellspring-issue" value={selected.issue} onChange={(event) => setParams({ issue: event.target.value })}>
            {wellspringIssues.map((issue) => <option key={issue.issue} value={issue.issue}>第 {issue.issue} 期｜{issue.title}</option>)}
          </select>
          <p role="status">{requestedIssue && !matchingIssue ? '所選期數暫無可公開閱讀的 PDF。目前顯示' : '目前顯示'}第 {selected.issue} 期。</p>
          <div className="wellspring-reader__links">
            <a className="text-link" href={`${fileUrl}/view`} target="_blank" rel="noreferrer">在新分頁開啟 PDF <ArrowUpRight size={15} /></a>
            <a className="text-link" href={folderUrl} target="_blank" rel="noreferrer">瀏覽 Google 雲端硬碟完整清單 <ArrowUpRight size={15} /></a>
          </div>
          <p>如果瀏覽器無法顯示下方預覽，可以在新分頁閱讀。</p>
          <iframe
            className="wellspring-reader__frame"
            title={`《心泉》第 ${selected.issue} 期 PDF 預覽`}
            src={`${fileUrl}/preview`}
            loading="lazy"
            referrerPolicy="no-referrer"
          />
        </div>
      </div></section>
    </>
  )
}

function CulturePage() {
  const culture = articles.filter((article) => article.category === '文化福傳')
  const featured = culture.find((article) => article.sourceUrl) ?? culture[0]
  return (
    <>
      <PageHero eyebrow="Faith & Culture" title="讓福音與文化相遇" text="透過文字、影像、詩歌與生命故事，在當代生活中展開更寬廣的信仰對話。" icon={<Feather />} />
      <section className="section section--paper"><div className="shell">
        <div className="featured-story"><div className="featured-story__art">{featured.sourceKind === 'video' ? <PlayCircle /> : <BookOpen />}<span>文化專題</span></div><div><span className="eyebrow">文化福傳專題</span><h2>{featured.title}</h2><p>{featured.excerpt}</p><Link className="button button--primary" to={`/article/${featured.slug}`}>閱讀專題 <ArrowRight size={17} /></Link></div></div>
        <SectionHeading eyebrow="選讀文章" title="在美與思想之間停留" />
        <div className="story-grid">{culture.map((article) => <article key={article.slug}><div><span>{article.category}</span><Feather /></div><time>{article.date}</time><h2>{article.title}</h2><p>{article.excerpt}</p><Link to={`/article/${article.slug}`}>繼續閱讀 <ArrowRight size={15} /></Link></article>)}</div>
      </div></section>
    </>
  )
}

function PrayerPage() {
  const prayer = articles.filter((item) => item.category === '默觀月訊')
  const article = prayer[0]
  return (
    <>
      <PageHero eyebrow="Contemplative Prayer" title="相逢寧靜中" text="整裝待發，隨時儆醒；在安靜、讀經與祈禱中，陪伴彼此成為天主眼中完整的自己。" icon={<Sparkles />} />
      <section className="section prayer-section"><div className="shell prayer-grid">
        <div className="prayer-quote"><SacredMark /><blockquote>禰是葡萄樹，我們是枝條，離開禰，我們什麼也不能做。<cite>若望福音 15:5</cite></blockquote></div>
        <div><span className="eyebrow">每日操練</span><h2>在規律裡，為心保留一片安靜。</h2><div className="practice-list"><div><strong>10</strong><span>分鐘讀聖經</span></div><div><strong>15</strong><span>分鐘歸心祈禱</span></div><div><strong>1</strong><span>句耶穌禱文</span></div></div><p>「耶穌基督天主子，求禰可憐我。」讓一句簡單的祈禱，陪伴呼吸，也陪伴一天的生活。</p></div>
      </div></section>
      <section className="section section--paper"><div className="shell"><SectionHeading eyebrow="默觀月訊" title="最新月訊選讀" /><article className="reading-feature"><div><span className="tag">{article.category}</span><h2>{article.title}</h2><p>{article.excerpt}</p><Link className="text-link" to={`/article/${article.slug}`}>閱讀月訊 <ArrowRight size={16} /></Link></div><div><Quote /><p>{article.excerpt}</p></div></article><SectionHeading eyebrow="持續偕行" title="歷期選讀" /><div className="story-grid">{prayer.slice(1).map((item) => <article key={item.slug}><time>{item.date}</time><h2>{item.title}</h2><p>{item.excerpt}</p><Link to={`/article/${item.slug}`}>閱讀月訊 <ArrowRight size={15} /></Link></article>)}</div></div></section>
    </>
  )
}

const searchIndex = [
  ...seedSearchEntries,
  ...articles.map((item) => ({ title: item.title, text: `${item.excerpt} ${item.author}`, to: `/article/${item.slug}`, type: item.category })),
  ...groups.map((item) => ({ title: item.name, text: `${item.description} ${item.location}`, to: `/groups/${item.slug}`, type: '分會' })),
  ...publications.filter(item => item.series === '芥子').map((item) => ({ title: `${item.series} ${item.issue}`, text: item.description, to: seedIssuePath(item.slug), type: '小會刊物' })),
  ...wellspringIssues.map(({ issue, title }) => ({ title: `心泉 第 ${issue} 期`, text: title, to: wellspringIssuePath(issue), type: '小會刊物' })),
]

function SearchPage() {
  const { items, loaded, error } = usePublishedContent()
  const [params, setParams] = useSearchParams()
  const initial = params.get('q') ?? ''
  const [query, setQuery] = useState(initial)
  useEffect(() => setQuery(initial), [initial])
  const results = useMemo(() => {
    const keyword = initial.trim().toLocaleLowerCase('zh-TW')
    const index = [...searchIndex, ...items.map(item => ({ title: item.title, text: `${item.body} ${item.groupIds.map(id => groups.find(x => x.slug === id)?.name || id).join('、')}`, to: activityPath(item), type: activityLabel(item.kind) }))]
    if (!keyword) return index
    return index.filter((item) => `${item.title} ${item.text} ${item.type}`.toLocaleLowerCase('zh-TW').includes(keyword))
  }, [initial, items])
  function submit(event: FormEvent) { event.preventDefault(); setParams(query.trim() ? { q: query.trim() } : {}) }
  return (
    <>
      <PageHero eyebrow="Search" title="搜尋小會網站" text="從活動、分會、刊物與文章中，找到你正在尋找的內容。" icon={<Search />} />
      <section className="section section--paper"><div className="shell search-page">
        <form role="search" aria-label="全站搜尋" onSubmit={submit}><Search aria-hidden="true" /><label className="sr-only" htmlFor="search-query">搜尋關鍵字</label><input id="search-query" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="輸入關鍵字" /><button type="submit" className="button button--primary">搜尋</button></form>
        {error && <p role="alert">{error}，目前僅顯示其他網站內容。</p>}
        <p className="result-count" role="status">{!loaded ? '活動資料載入中…' : initial ? `「${initial}」共找到 ${results.length} 筆結果` : `瀏覽${error ? '目前可用的' : '全部'} ${results.length} 筆內容`}</p>
        <div className="search-results">{results.map((item, index) => <Link to={item.to} key={`${item.to}-${index}`}><span className="tag">{item.type}</span><div><h2>{item.title}</h2><p>{item.text}</p></div><ArrowUpRight aria-hidden="true" /></Link>)}{loaded && results.length === 0 && <div className="empty-state"><Search aria-hidden="true" /><h2>沒有找到相符內容</h2><p>試試較短的關鍵字，或瀏覽活動與刊物。</p></div>}</div>
      </div></section>
    </>
  )
}

function ArticlePage() {
  const { slug } = useParams()
  const article = articles.find((item) => item.slug === slug)
  const item = article
  if (!item) return <ManagedArticle legacySlug={slug} />
  const guide = articleGuides[item.slug as keyof typeof articleGuides]
  return (
    <article className="article-page">
      <header><div className="shell article-header"><span className="tag">{item.category}</span><h1>{item.title}</h1><div><time>{item.date}</time><span>{item.author}</span></div></div></header>
      <div className="shell article-body"><aside><SacredMark compact /><span>在基督的愛內<br />共同成長</span></aside><div className="prose"><p className="source-note">發布日期：{formatDate(item.date)}；活動日期請依內文與行事曆查閱。</p>{guide ? <EntryGuide guide={guide} /> : item.content.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}{item.links?.map((link) => <p key={link.url}><OfficialSource url={link.url} label={link.label} /></p>)}<hr /><p className="source-note">{guide ? '本站提供原創導讀；完整月訊、經文與書籍選讀請見原文。' : '本頁為原官網公開內容的新版摘要。歷史資料、活動細節及完整影像以小會正式公告為準。'}</p><OfficialSource url={item.sourceUrl} /></div></div>
    </article>
  )
}

function NotFound() {
  return <section className="not-found"><SacredMark /><span className="eyebrow">404</span><h1>這一頁暫時找不到</h1><p>也許內容正在整理，或網址已經更新。</p></section>
}

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/activities" element={<ActivitiesPage />} />
        <Route path="/groups/:slug" element={<GroupPage />} />
        <Route path="/admin" element={<ContentManager />} />
        <Route path="/announcements" element={<ManagedPage kind="notice" />} />
        <Route path="/activity-notices" element={<ManagedPage kind="notice" />} />
        <Route path="/activity/:id" element={<ManagedArticle />} />
        <Route path="/records" element={<ManagedPage kind="record" />} />
        <Route path="/calendar" element={<CalendarPage />} />
        <Route path="/publications" element={<PublicationsPage />} />
        <Route path="/publications/seed/:issue" element={<SeedPublication />} />
        <Route path="/publications/seed/:issue/:articleId" element={<SeedPublication />} />
        <Route path="/publications/wellspring" element={<WellspringPage />} />
        <Route path="/culture" element={<CulturePage />} />
        <Route path="/prayer" element={<PrayerPage />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/article/:slug" element={<ArticlePage />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Layout>
  )
}
