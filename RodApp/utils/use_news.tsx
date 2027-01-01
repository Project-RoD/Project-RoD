import { createContext, ReactNode, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { Article, getNews } from './talk_api';

// How long to wait before asking for news again. Every time can start paid ratings of new articles
const PAUSE = 60 * 1000;

type News = {
  articles: Article[] | 'loading' | 'failed';
  /** Call this when a screen with news opens. The old news stays until the new is here */
  refresh: () => void;
  tryAgain: () => void;
  /** The article the user has chosen. A new object each time, also when it's the same article */
  chosen: { link: string } | null;
  choose: (link: string) => void;
  /** Only articles at this level, or null for all */
  level: string | null;
  setLevel: (level: string | null) => void;
};

const NewsContext = createContext<News | null>(null);

/** Goes around the tabs, so Hjem and Medier show the same news and only ask for it once. */
export function NewsProvider({ children }: { children: ReactNode }) {
  const [articles, setArticles] = useState<News['articles']>('loading');
  const [chosen, setChosen] = useState<News['chosen']>(null);
  const [level, setLevel] = useState<string | null>(null);
  const dontAskBefore = useRef(0);

  const refresh = useCallback(async () => {
    if (Date.now() < dontAskBefore.current) return;
    dontAskBefore.current = Date.now() + PAUSE;
    try {
      const news = await getNews();
      setArticles(news.length > 0 ? news : 'failed');
      if (news.length === 0 || news.some((article) => !article.level)) dontAskBefore.current = 0;
    } catch (e) {
      console.warn('Could not get the news', e);
      dontAskBefore.current = 0;
      setArticles((before) => (Array.isArray(before) ? before : 'failed'));
    }
  }, []);

  const news = useMemo(() => ({
    articles, refresh, chosen, level, setLevel,
    tryAgain: () => {
      setArticles('loading');
      refresh();
    },
    choose: (link: string) => setChosen({ link }),
  }), [articles, refresh, chosen, level]);
  return <NewsContext value={news}>{children}</NewsContext>;
}

/** People learn bokmål, so the article we pick for them is in bokmål. If none is, any article will do. */
export function inBokmal(articles: Article[]): Article[] {
  const bokmal = articles.filter(({ language }) => language === 'bokmål');
  return bokmal.length > 0 ? bokmal : articles;
}

export function useNews(): News {
  const news = useContext(NewsContext);
  if (!news) throw new Error('The news needs NewsProvider around the tabs');
  return news;
}
