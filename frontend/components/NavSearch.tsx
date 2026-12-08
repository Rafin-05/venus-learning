'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import type {KeyboardEvent as ReactKeyboardEvent} from 'react';
import Link from 'next/link';
import {usePathname,useRouter} from 'next/navigation';
import {api,list,Course} from '../lib/api';
import {imageSource, COURSE_PLACEHOLDER} from './CourseCard';
import styles from './NavSearch.module.css';

// The course list is fetched lazily (first focus/typing) and cached for the
// session, so the nav search is instant after the first use and does not add
// a request to every page load.
let cachedCourses: Course[] | null = null;
let cachedPromise: Promise<Course[]> | null = null;
function loadCourses(): Promise<Course[]> {
  if (cachedCourses) return Promise.resolve(cachedCourses);
  if (!cachedPromise) {
    cachedPromise = api('/courses/')
      .then(d => { cachedCourses = list(d) as Course[]; return cachedCourses; })
      .catch(err => { cachedPromise = null; throw err; });
  }
  return cachedPromise;
}

export type ScoredCourse = {course: Course; score: number};

// Strong search: case-insensitive, partial matches, every word must match
// somewhere (title, category, instructor or description). Ranked with title
// matches first: title starts-with 100, title contains 80, category 60,
// instructor 50, description 30. Ties break alphabetically by title.
export function scoreCourses(courses: Course[], query: string): ScoredCourse[] {
  const words = query.toLowerCase().split(/\s+/).map(w => w.trim()).filter(Boolean);
  if (!words.length) return [];
  const scored: ScoredCourse[] = [];
  for (const course of courses) {
    const title = (course.title || '').toLowerCase();
    const category = (course.category || '').toLowerCase();
    const instructor = (course.instructor_name || '').toLowerCase();
    const description = (course.description || '').toLowerCase();
    let score = 0;
    let matchedAll = true;
    for (const word of words) {
      let best = 0;
      if (title.startsWith(word)) best = 100;
      else if (title.includes(word)) best = 80;
      else if (category.includes(word)) best = 60;
      else if (instructor.includes(word)) best = 50;
      else if (description.includes(word)) best = 30;
      if (!best) { matchedAll = false; break; }
      score += best;
    }
    if (matchedAll) scored.push({course, score});
  }
  scored.sort((a, b) => b.score - a.score || a.course.title.localeCompare(b.course.title));
  return scored;
}

function SearchIcon() {
  return <svg className={styles.icon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><line x1="16.5" y1="16.5" x2="21" y2="21"/></svg>;
}

export default function NavSearch() {
  const router = useRouter();
  const pathname = usePathname();
  const [q, setQ] = useState('');
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [mobileOpen, setMobileOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const results = useMemo(
    () => (q.trim() ? scoreCourses(courses, q).slice(0, 8) : []),
    [courses, q],
  );
  const showDropdown = open && q.trim().length > 0;

  function ensureLoaded() {
    if (cachedCourses) { setCourses(cachedCourses); return; }
    if (loading) return;
    setLoading(true);
    setLoadError(false);
    loadCourses()
      .then(setCourses)
      .catch(() => setLoadError(true))
      .finally(() => setLoading(false));
  }

  // Close the dropdown (and the mobile panel) on navigation.
  useEffect(() => { setOpen(false); setActive(-1); setMobileOpen(false); }, [pathname]);
  // Close on Escape or a click outside the search.
  useEffect(() => {
    if (!open && !mobileOpen) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') { setOpen(false); setMobileOpen(false); inputRef.current?.blur(); }
    }
    function onPointer(event: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) { setOpen(false); setMobileOpen(false); }
    }
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onPointer);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('mousedown', onPointer); };
  }, [open, mobileOpen]);

  function goToCourses(query: string) {
    setOpen(false);
    setMobileOpen(false);
    router.push(`/courses?q=${encodeURIComponent(query.trim())}`);
  }

  function onKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown' && results.length) {
      event.preventDefault();
      setActive(prev => (prev + 1) % results.length);
    } else if (event.key === 'ArrowUp' && results.length) {
      event.preventDefault();
      setActive(prev => (prev <= 0 ? results.length - 1 : prev - 1));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (active >= 0 && results[active]) {
        const course = results[active].course;
        setOpen(false); setMobileOpen(false); setQ('');
        router.push(`/courses/${course.id}`);
      } else if (q.trim()) {
        goToCourses(q);
      }
    }
  }

  function pick(course: Course) {
    setOpen(false); setMobileOpen(false); setQ('');
    router.push(`/courses/${course.id}`);
  }

  const listId = 'nav-course-search-results';

  return (
    <div ref={rootRef} className={`${styles.search}${mobileOpen ? ` ${styles.mobileOpen}` : ''}`}>
      <button
        type="button"
        className={styles.toggle}
        aria-label="Search courses"
        aria-expanded={mobileOpen}
        onClick={() => {
          setMobileOpen(prev => !prev);
          if (!mobileOpen) { ensureLoaded(); setTimeout(() => inputRef.current?.focus(), 0); }
        }}
      >
        <SearchIcon />
      </button>
      <div className={styles.box} role="search">
        <SearchIcon />
        <input
          ref={inputRef}
          type="search"
          role="combobox"
          aria-label="Search courses"
          aria-expanded={showDropdown}
          aria-controls={listId}
          aria-activedescendant={active >= 0 && results[active] ? `nav-search-result-${results[active].course.id}` : undefined}
          placeholder="Search courses…"
          autoComplete="off"
          value={q}
          onFocus={() => { ensureLoaded(); if (q.trim()) setOpen(true); }}
          onChange={event => { ensureLoaded(); setQ(event.target.value); setOpen(true); setActive(-1); }}
          onKeyDown={onKeyDown}
        />
        {q && (
          <button type="button" className={styles.clear} aria-label="Clear search" onClick={() => { setQ(''); setActive(-1); inputRef.current?.focus(); }}>
            ×
          </button>
        )}
      </div>
      {showDropdown && (
        <div className={styles.results} id={listId} role="listbox" aria-label="Course search results">
          {loading && <div className={styles.state}>Searching…</div>}
          {!loading && loadError && (
            <button type="button" className={styles.state} onClick={ensureLoaded}>
              Could not load courses. Tap to try again.
            </button>
          )}
          {!loading && !loadError && results.length === 0 && (
            <>
              <div className={styles.state}>No courses match “{q.trim()}”.</div>
              <Link className={styles.all} href="/courses" onClick={() => { setOpen(false); setMobileOpen(false); setQ(''); }}>
                Browse all courses →
              </Link>
            </>
          )}
          {!loading && !loadError && results.map(({course}, index) => {
            const isFree = course.is_free !== false;
            const price = isFree ? 'Free' : (course.price === undefined || course.price === '' ? 'Paid course' : String(course.price));
            return (
              <Link
                key={course.id}
                id={`nav-search-result-${course.id}`}
                role="option"
                aria-selected={index === active}
                className={`${styles.result}${index === active ? ` ${styles.active}` : ''}`}
                href={`/courses/${course.id}`}
                onMouseEnter={() => setActive(index)}
                onClick={() => pick(course)}
              >
                <img src={imageSource(course.thumbnail, COURSE_PLACEHOLDER)} alt="" loading="lazy" />
                <span className={styles.resultText}>
                  <span className={styles.resultTitle}>{course.title}</span>
                  <span className={styles.resultMeta}>{course.category || 'Learning path'} · By {course.instructor_name || 'Venus instructor'} · {price}</span>
                </span>
              </Link>
            );
          })}
          {!loading && !loadError && results.length > 0 && (
            <button type="button" className={styles.all} onClick={() => goToCourses(q)}>
              See all results for “{q.trim()}” →
            </button>
          )}
        </div>
      )}
    </div>
  );
}
