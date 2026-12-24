import Link from 'next/link'
import { Gift } from 'lucide-react'
export default function NotFound() {
  return <main className="status-page"><div><Gift size={43}/><h1>We couldn’t find that surprise.</h1>
    <p>Check your link or ask the person who sent it to share it again.</p>
    <Link href="/" className="button button-outline">Back to WishWithMe</Link></div></main>
}
