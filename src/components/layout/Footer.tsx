import Link from 'next/link';
import { FileText } from 'lucide-react';

export function Footer() {
  return (
    <footer className="mt-auto border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-3">
          <div>
            <div className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-[#12345A]" />
              <span className="font-bold text-[#12345A]">RTI Auto-Responder</span>
            </div>
            <p className="mt-3 text-sm text-slate-600">
              An AI-assisted Right to Information management platform built as a
              demonstration project. AI generates draft responses only; authorized
              officers retain full approval control.
            </p>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-slate-900">Portal Links</h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li>
                <Link href="/" className="hover:text-[#12345A]">
                  Home
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-[#12345A]">
                  About RTI Act, 2005
                </Link>
              </li>
              <li>
                <Link href="/how-it-works" className="hover:text-[#12345A]">
                  How AI Processing Works
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-slate-900">Access</h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li>
                <Link href="/login" className="hover:text-[#12345A]">
                  Citizen &amp; Officer Login
                </Link>
              </li>
              <li>
                <Link href="/register" className="hover:text-[#12345A]">
                  New Citizen Registration
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 border-t border-slate-200 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>
            Demonstration Project — Not affiliated with or endorsed by the Government of India.
          </p>
          <p>&copy; 2026 RTI Auto-Responder Demo</p>
        </div>
      </div>
    </footer>
  );
}
