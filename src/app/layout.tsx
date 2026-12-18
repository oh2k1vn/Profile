import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Toaster } from 'sonner';
import { QueryProvider } from '@/core/providers/query-provider';
import './globals.css';

export const metadata: Metadata = {
  title: 'Modular Hub — CRM & Personal Workspace',
  description: 'All-in-One Modular CRM & Personal Hub',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="vi" className="dark" suppressHydrationWarning>
      <body className="min-h-screen bg-background font-sans text-foreground antialiased">
        <QueryProvider>{children}</QueryProvider>
        <Toaster theme="dark" position="top-right" richColors />
      </body>
    </html>
  );
}
