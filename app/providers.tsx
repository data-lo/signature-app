'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { ToastBar, Toaster } from 'react-hot-toast';
import { useLocale } from 'next-intl';
import { formatToastMessage } from '@/lib/format-toast-message';
import { ThemeProvider } from 'next-themes';

import { TranslatorBridge } from '@/components/i18n/translator-bridge';
import { WebVitalsReporter } from '@/components/observability/WebVitalsReporter';

export function Providers({ children }: { children: React.ReactNode }) {
  const locale = useLocale();
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            refetchOnWindowFocus: false,
            refetchOnReconnect: false,
            refetchInterval: false,
            staleTime: 1000 * 60 * 5,
          },
        },
      }),
  );

  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      <QueryClientProvider client={queryClient}>
        <TranslatorBridge />
        <WebVitalsReporter />
        {children}
        <Toaster position="top-right">
          {(toast) => <ToastBar toast={{ ...toast, message: typeof toast.message === 'string' ? formatToastMessage(toast.message, locale) : toast.message }} />}
        </Toaster>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
