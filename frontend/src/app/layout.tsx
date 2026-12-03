import type { Metadata } from 'next';
import 'katex/dist/katex.min.css';
import './globals.css';

export const metadata: Metadata = {
  title: 'AspirantsLikeYou — AI Exam Mentor & Free PYQ Hub',
  description:
    'Real-time AI chatbot & free PYQ platform for JEE Mains & Advanced, NEET, GATE (CS, DA, ME, CE, EE, EC, CH), CAT, MAT, and XAT.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
