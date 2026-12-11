import { useEffect, useState, type CSSProperties } from 'react'
import { ChevronRight, ExternalLink } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { publications } from './data/site'
import index from './data/seed/index.json'

type SeedEntry = {
  id: number
  title: string
  sourceUrl: string
  author?: string
  publisher?: string
  publisherUrl?: string
  summary?: string
  guide?: { intro: string; sections: { title: string; text: string }[] }
  relatedLinks?: { label: string; url: string }[]
}
type Edition = keyof typeof index
type ArticleBodies = Record<string, string>

const editions: Record<Edition, SeedEntry[]> = index
const loadBodies: Record<Edition, () => Promise<{ default: ArticleBodies }>> = {
  71: () => import('./data/seed/71.json'),
  72: () => import('./data/seed/72.json'),
  73: () => import('./data/seed/73.json'),
}

export const seedIssuePath = (slug: string) => '/publications/seed/' + slug.replace(/^seed-/, '')
const entryPath = (issue: string, id: number) => '/publications/seed/' + issue + '/' + id
export const seedSearchEntries = Object.entries(editions).flatMap(([issue, entries]) =>
  entries.map(entry => ({
    title: entry.title,
    text: ['《芥子》第 ' + issue + ' 期', entry.author, entry.publisher, entry.summary].filter(Boolean).join(' · '),
    to: entryPath(issue, entry.id),
    type: '芥子',
  })),
)

function OriginalLink({ url, label }: { url: string; label: string }) {
  return <a className="text-link official-source" href={url} target="_blank" rel="noreferrer">{label} <ExternalLink size={15} aria-hidden="true" /></a>
}

export function EntryGuide({ guide }: { guide: NonNullable<SeedEntry['guide']> }) {
  return <div className="seed-body">
    <p><strong>小會導讀</strong></p>
    <p>{guide.intro}</p>
    {guide.sections.map(section => <div key={section.title}>
      <h3>{section.title}</h3>
      <p>{section.text}</p>
    </div>)}
  </div>
}

function EntryBody({ issue, entry }: { issue: Edition; entry: SeedEntry }) {
  const [body, setBody] = useState<string>()
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (entry.summary || entry.guide) return
    let active = true
    loadBodies[issue]().then(({ default: articles }) => {
      if (!active) return
      const content = articles[String(entry.id)]
      if (content) setBody(content)
      else setFailed(true)
    }).catch(() => {
      if (active) setFailed(true)
    })
    return () => { active = false }
  }, [issue, entry.id, entry.summary, entry.guide])

  if (entry.guide) return <EntryGuide guide={entry.guide} />
  if (entry.summary) return <><h2>文章摘要</h2><p>{entry.summary}</p></>
  if (failed) return <p role="alert">文章暫時無法載入，請使用下方原官網連結閱讀。</p>
  if (!body) return <p role="status">正在載入文章…</p>
  // Stored snapshots include only allowlisted HTML and public source URLs.
  return <div className="seed-body" dangerouslySetInnerHTML={{ __html: body }} />
}

// The downloadable EPUB and the browser view use the same reviewed issue order.
const seed73Epub = '/ebooks/seed-73.epub'
const seed73Reader = '/publications/seed/73/read'
type Tone = 'light' | 'sepia' | 'dark'

function SeedContinuousReader({ articles, sourceUrl }: { articles: SeedEntry[]; sourceUrl?: string }) {
  const [bodies, setBodies] = useState<ArticleBodies>()
  const [failed, setFailed] = useState(false)
  const [font, setFont] = useState(19)
  const [tone, setTone] = useState<Tone>('light')

  useEffect(() => {
    let active = true
    loadBodies[73]().then(({ default: content }) => {
      if (active) setBodies(content)
    }).catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!bodies) return
    const anchor = window.location.hash.slice(1)
    if (/^seed-entry-\d+$/.test(anchor)) document.getElementById(anchor)?.scrollIntoView()
  }, [bodies])

  return <article className="seed-reader" data-tone={tone} style={{ '--seed-reader-font': font + 'px' } as CSSProperties}>
    <header className="seed-reader__top">
      <p className="seed-reader__eyebrow">小會刊物・連續閱讀</p>
      <h1>《芥子》第 73 期</h1>
      <p>依原刊目錄連續閱讀；轉載條目提供摘要或導讀，並保留原文連結。</p>
      <div className="seed-reader__controls" role="group" aria-label="閱讀設定">
        <label>字級 <input type="range" min="16" max="30" value={font} onChange={event => setFont(Number(event.target.value))} /><output>{font} px</output></label>
        <label>色調 <select value={tone} onChange={event => setTone(event.target.value as Tone)}>
          <option value="light">明亮</option><option value="sepia">暖紙</option><option value="dark">深色</option>
        </select></label>
      </div>
      <div className="seed-reader__actions">
        <a href={seed73Epub} download="芥子第73期.epub">下載 EPUB</a>
        <Link to="/publications/seed/73">開啟原有目錄</Link>
      </div>
    </header>
    <div className="seed-reader__layout">
      <details className="seed-reader__toc" id="seed-reader-toc">
        <summary>本期閱讀目錄（{articles.length} 篇）</summary>
        <nav aria-label="本期閱讀目錄"><ol>
          {articles.map(item => <li key={item.id}><a href={'#seed-entry-' + item.id}>{item.title}</a></li>)}
        </ol></nav>
      </details>
      <div className="seed-reader__chapters">
        {!bodies && !failed && <p role="status">正在載入本期文章…</p>}
        {failed && <p role="alert">文章暫時無法載入。請使用各篇原文連結，或下載上方 EPUB。</p>}
        {articles.map(item => <section className="seed-reader__chapter" key={item.id} id={'seed-entry-' + item.id} tabIndex={-1} aria-labelledby={'seed-title-' + item.id}>
          <h2 id={'seed-title-' + item.id}>{item.title}</h2>
          {(item.author || item.publisher) && <p className="seed-reader__byline">{item.author || item.publisher}</p>}
          {item.guide ? <EntryGuide guide={item.guide} /> : item.summary
            ? <><p className="seed-reader__byline">轉載摘要</p><p>{item.summary}</p></>
            : bodies?.[String(item.id)] && <div className="seed-body" dangerouslySetInnerHTML={{ __html: bodies[String(item.id)] }} />}
          <div className="seed-reader__actions">
            <a href={item.sourceUrl} target="_blank" rel="noreferrer">{item.summary ? '前往原文閱讀全文' : '查看原刊文章'}</a>
            {item.publisherUrl && <a href={item.publisherUrl} target="_blank" rel="noreferrer">{item.guide ? (item.publisher === '梵蒂岡新聞網' ? '到梵蒂岡新聞網讀全文' : '閱讀原刊 PDF') : '刊載來源'}</a>}
            {item.relatedLinks?.map(link => <a key={link.url} href={link.url} target="_blank" rel="noreferrer">{link.label}</a>)}
          </div>
        </section>)}
        <footer className="seed-reader__actions">
          <a href="#seed-reader-toc">回本期閱讀目錄</a>
          {sourceUrl && <a href={sourceUrl} target="_blank" rel="noreferrer">查看原官網本期目錄</a>}
        </footer>
      </div>
    </div>
  </article>
}

export default function SeedPublication() {
  const { issue, articleId } = useParams()
  const publication = publications.find(item => item.series === '芥子' && item.slug === 'seed-' + issue)
  const articles = issue && Object.hasOwn(editions, issue) ? editions[issue as Edition] : undefined
  const continuousReader = issue === '73' && articleId === 'read'
  const entry = articleId && !continuousReader ? articles?.find(item => String(item.id) === articleId) : undefined

  if (!issue || !publication || !articles || (articleId && !entry && !continuousReader)) {
    return <section className="not-found"><h1>找不到這一期或文章</h1><Link className="text-link" to="/publications">瀏覽小會刊物</Link></section>
  }

  const issueName = '《芥子》' + publication.issue
  if (continuousReader) return <SeedContinuousReader articles={articles} sourceUrl={publication.sourceUrl} />
  if (!entry) {
    return <article className="article-page">
      <header><div className="shell article-header">
        <h1>{issueName}</h1>
        <div><time dateTime={publication.date}>{publication.date}</time><span>共 {articles.length} 篇</span></div>
      </div></header>
      <section className="shell seed-contents">
        {issue === '73' && <div className="seed-contents__reader-links" aria-label="第 73 期閱讀方式">
          <Link className="button button--primary" to={seed73Reader}>站內連續閱讀</Link>
          <a className="text-link" href={seed73Epub} download="芥子第73期.epub">下載 EPUB</a>
        </div>}
        <nav aria-labelledby="seed-contents-heading">
          <h2 id="seed-contents-heading">本期目錄</h2>
          <ul>
            {articles.map(item => <li key={item.id}>
              <Link to={entryPath(issue, item.id)}>
                <span>{item.title}{(item.author || item.publisher) && <small>{item.author || item.publisher}</small>}</span>
                <ChevronRight size={16} aria-hidden="true" />
              </Link>
            </li>)}
          </ul>
        </nav>
        {publication.sourceUrl && <OriginalLink url={publication.sourceUrl} label="查看原官網本期目錄" />}
      </section>
    </article>
  }

  return <article className="article-page">
    <header><div className="shell article-header">
      <span className="tag">{issueName}</span>
      <h1>{entry.title}</h1>
      {entry.author && <div>{entry.author}</div>}
    </div></header>
    <div className="shell prose seed-reading">
      {entry.publisher && <p>{entry.guide ? '原報導來源' : '刊載來源'}：{entry.publisher}</p>}
      <EntryBody key={entry.id} issue={issue as Edition} entry={entry} />
      <div className="source-links">
        <OriginalLink url={entry.sourceUrl} label={entry.summary ? '在原官網閱讀全文' : '查看原官網文章'} />
        {entry.publisherUrl && <OriginalLink url={entry.publisherUrl} label={entry.guide ? (entry.publisher === '梵蒂岡新聞網' ? '到梵蒂岡新聞網讀全文' : '閱讀原刊 PDF') : '前往刊載來源'} />}
        {entry.relatedLinks?.map(link => <OriginalLink key={link.url} url={link.url} label={link.label} />)}
      </div>
    </div>
  </article>
}
