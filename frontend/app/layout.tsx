import './globals.css';
import Link from 'next/link';
import AppNav from '../components/AppNav';
import ConstellationBackground from '../components/ConstellationBackground';
import {connection} from 'next/server';
export const metadata = {title:'Venus Learning | Learn with purpose',description:'Practical courses, coding practice, and learning challenges for your next chapter.'};
export const viewport = {themeColor:'#070b1a'};
/* Theme boot script — runs before first paint so a stored light theme
   never flashes dark first. Dark is the default; only an explicit
   localStorage 'venus-theme' = 'light' switches it. */
const themeBoot = `(function(){try{if(window.localStorage.getItem('venus-theme')==='light'){document.documentElement.dataset.theme='light';var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute('content','#f8f7fc');}}catch(e){}})();`;
export default async function Layout({children}:{children:React.ReactNode}) {
  await connection();
  return <html lang="en" suppressHydrationWarning><head>
    <link rel="preconnect" href="https://fonts.googleapis.com"/>
    <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous"/>
    <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Playfair+Display:wght@600;700&display=swap" rel="stylesheet"/>
    <script dangerouslySetInnerHTML={{__html: themeBoot}} />
  </head><body><ConstellationBackground/><AppNav/>{children}<footer className="footer"><div className="container footergrid"><div><Link href="/" className="brand" aria-label="Venus Learning — home"><img src="/venus-wordmark.png" alt="Venus Learning" className="footlogo"/></Link><p>Learning that meets you where you are.</p></div><div><b>Learn with purpose</b><p><Link href="/courses">Course catalog</Link> · <Link href="/contests">Contest & Hackathon</Link> · <Link href="/profile">Account</Link></p><p className="muted"><Link href="/login/judge">Judge sign in</Link> · <Link href="/login/admin">Admin sign in</Link></p></div></div></footer></body></html>;
}
