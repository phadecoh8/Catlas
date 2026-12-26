import type {
  Metadata,
} from 'next';
import type {
  Viewport,
} from 'next';
import './globals.css';
import './home.css';
import {
  themeInitScript,
} from '@/lib/theme';
import {
  Providers,
} from './providers';

export const metadata: Metadata = {
  title: 'Catlas | Find your place. Find your way.',
  description:
    'Find buildings, rooms and campus landmarks, then follow a clear walking route with Catlas.',
  icons: {
    icon: {
      type: 'image/png',
      url: '/favicon.png',
    },
    apple: {
      type: 'image/png',
      url: '/favicon.png',
    },
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: themeInitScript,
          }}
        />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
