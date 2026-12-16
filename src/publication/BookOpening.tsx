import { detectCurrentBookAnchor } from '../utils/navHistory.ts';
import { inquiries } from '../data/inquiries.ts';
import { useEffect, useRef, useState } from 'react';
import { Orbit, ArrowLeft, ArrowRight, BookOpen, Menu, Moon, Search, Sun, X, Bookmark } from 'lucide-react';
import { BOOK_IMPRINT, type ActiveChapter } from '../data/bookCatalog.ts';
import { prefetchChapter } from '../utils/chapterPrefetch.ts';
import { withBaseUrl } from '../utils/assetUrl.ts';
import { ProofIndex } from '../components/proof/Proof.tsx';

function FlightLaunch() {
  const [open,setOpen]=useState(false);
  const modal=useRef<HTMLDialogElement>(null);
  const frame=useRef<HTMLIFrameElement>(null);
  useEffect(()=>{
    if(!open)return;
    const el=modal.current!;
    el.showModal();
    const onMessage=(e:MessageEvent)=>{
      if(e.source===frame.current?.contentWindow&&e.data==='close-wave-flight')el.close();
    };
    window.addEventListener('message',onMessage);
    return ()=>window.removeEventListener('message',onMessage);
  },[open]);
  return <>
    <button type="button" className="flight-launch" aria-haspopup="dialog" onClick={()=>setOpen(true)}>
      <Orbit size={19}/> 电波之旅 · 3D
    </button>
    {open && <dialog className="book-flight" ref={modal} aria-label="电波之旅" onClose={()=>setOpen(false)}
      onKeyDown={e=>e.stopPropagation()} data-no-math="true">
      <button type="button" onClick={()=>modal.current?.close()}><ArrowLeft size={16}/> 返回封面</button>
      <iframe ref={frame} title="电波之旅三维探索" src={withBaseUrl('src/flight/index.html')}/>
    </dialog>}
  </>;
}

const links = [
  ['toc', '全书目录'], ['field-atlas', '电磁图志'], ['preface', '写给读者'], ['methodology', '方法论'],
  ['antenna-atlas', '天线图谱'], ['studio', '导学与演练'], ['appendix', '附录'],
];

interface OpeningProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenSearch: () => void;
  navigate: (anchor: string) => void;
  resume: ActiveChapter | null;
  onSelectChapter: (ch: ActiveChapter, section?: string) => void;
}

export function BookOpening({ theme, onToggleTheme, onOpenSearch, navigate, resume, onSelectChapter }: OpeningProps) {
  const [menu, setMenu] = useState(false);
  const [current, setCurrent] = useState<string>();
  const bar = useRef<HTMLElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const chapter = resume ?? 1;
  const frontispiece = current === 'field-atlas' || current === 'preface';

  useEffect(() => {
    const update = () => setCurrent(detectCurrentBookAnchor(document));
    const event = 'onscrollend' in document ? 'scrollend' : 'scroll';
    update();
    document.addEventListener(event, update, { passive: true });
    return () => document.removeEventListener(event, update);
  }, []);

  useEffect(() => {
    if (!menu) return;
    const dismiss = (event: PointerEvent) => {
      if (!bar.current?.contains(event.target as Node)) setMenu(false);
    };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [menu]);

  function jump(id: string) {
    setMenu(false);
    navigate(id);
  }

  return <>
    <header className={frontispiece ? 'edition-bar is-frontispiece' : 'edition-bar'} ref={bar} onKeyDown={e => {
      if (e.key === 'Escape' && menu) {
        setMenu(false);
        menuButton.current?.focus();
      }
    }}>
      <div className="edition-width">
        <a href="#book" className="edition-brand" onClick={e => { e.preventDefault(); jump('cover'); }}>
          <svg viewBox="0 0 44 40" width="41" height="38" fill="none" stroke="currentColor" strokeWidth="1.55" aria-hidden="true">
            {[0,1,2,3,4].map(i => <path key={i} d={`M1 ${15+i*3.6} C11 ${-6+i*3.6} 28 ${35+i*3.6} 43 ${10+i*3.6}`} />)}
            <circle cx="30" cy="7" r="3.3" fill="var(--c-copper)" stroke="none" />
          </svg>
          {BOOK_IMPRINT.title}
        </a>
        <nav id="edition-links" className={menu ? 'is-open' : ''} aria-label="全书导航">
          {links.map(([id, label]) =>
            <a key={id} href={`#book/${id}`} aria-current={current === id ? 'location' : undefined}
              onClick={e => {
                if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
                e.preventDefault();
                jump(id);
              }}>{label}</a>)}
        </nav>
        <div className="edition-tools">
          <button type="button" aria-label="全书快速检索" title="全书检索（Ctrl+K）" onClick={() => { setMenu(false); onOpenSearch(); }}>
            <Search size={18}/><span>检索</span><kbd>Ctrl K</kbd>
          </button>
          <button type="button" aria-label="切换浅色或深色阅读主题" title={theme === 'light' ? '夜间阅读' : '日间阅读'} onClick={onToggleTheme}>
            {theme === 'light' ? <Moon size={18}/> : <Sun size={18}/>}
          </button>
          <button type="button" aria-label="学习档案" title="学习档案与收藏" onClick={() => jump('archive')}>
            <Bookmark size={18}/><span>学习档案</span>
          </button>
          <button type="button" ref={menuButton} aria-label="全书导航" aria-controls="edition-links" aria-expanded={menu} onClick={() => setMenu(!menu)}>
            {menu ? <X size={21}/> : <Menu size={21}/>}
          </button>
        </div>
      </div>
    </header>

    <section id="cover" className="edition-cover" aria-labelledby="edition-title">
      <img src={withBaseUrl('/field-engraving.webp')} alt="群山晨雾中，一座射电望远镜仰望天空。封面艺术插画。" fetchPriority="high"/>
      <div className="edition-width">
        <div className="edition-kicker">电子信息与通信工程　·　交互式数字教材</div>
        <h1 id="edition-title">{BOOK_IMPRINT.title}</h1>
        <div className="edition-en" lang="en">Antennas &amp; Radio Wave Propagation</div>
        <p>一根导线，如何让远方听见这里？</p>
        <div className="edition-cta">
          <button type="button" onPointerEnter={() => prefetchChapter(chapter)}
            onFocus={() => prefetchChapter(chapter)} onClick={() => onSelectChapter(chapter)}>
            <BookOpen size={18}/>{resume ? `继续第 ${resume} 章` : '开始阅读'}<ArrowRight size={17}/>
          </button>
          <FlightLaunch />
          <button type="button" onClick={() => onSelectChapter(1, '1.2')}>
            试读 · 电流与三维远场
          </button>
        </div>
        <div className="edition-facts">
          <span>全书 <b>{BOOK_IMPRINT.totalChapters}</b> 章</span>
          <span><b>{inquiries.size}</b> 组交互探究</span>
          <ProofIndex enter={(ch, id) => onSelectChapter(ch, id)} />
          <span><b>{BOOK_IMPRINT.totalChapters}</b> 项综合设计实验</span>
        </div>
      </div>
    </section>
  </>;
}
