import type {Metadata} from 'next';
import './style.css';
export const metadata: Metadata = {title:'LessonRecovery',description:'Әр сабақ маңызды — әр тақырып өз орнында'};
export default function Layout({children}:{children:React.ReactNode}) {
  return <html lang="kk" suppressHydrationWarning><body>{children}</body></html>;
}