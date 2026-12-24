import type { Metadata } from 'next'
import './globals.css'
export const metadata: Metadata = {
  title: { default: 'WishWithMe · Birthday surprises, beautifully made', template: '%s · WishWithMe' },
  description: 'Create a personal birthday surprise with photos, a gift to unwrap, and a private 48-hour share link.',
  icons: { icon: '/icon.svg' },
}
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>
}
