import Link from 'next/link';
import { BookOpen, Clock, Scale, ShieldAlert } from 'lucide-react';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export default function AboutRTIPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-10">
          <h1 className="text-3xl font-bold text-[#12345A] sm:text-4xl">
            About the Right to Information (RTI) Act, 2005
          </h1>
          <p className="mt-3 text-lg text-slate-600">
            Understanding citizen rights, statutory timelines, and how this
            demonstration platform supports Public Information Officers.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardHeader>
              <BookOpen className="h-6 w-6 text-[#12345A] mb-1" />
              <CardTitle>Citizen Empowerment</CardTitle>
            </CardHeader>
            <CardContent className="text-sm leading-relaxed text-slate-600">
              The Right to Information Act, 2005 empowers citizens to request
              timely information from public authorities, promoting transparency
              and accountability in public administration.
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <Clock className="h-6 w-6 text-[#F59E0B] mb-1" />
              <CardTitle>30-Day Response Timeline</CardTitle>
            </CardHeader>
            <CardContent className="text-sm leading-relaxed text-slate-600">
              Under standard provisions, a Public Information Officer (PIO) is
              expected to provide information within 30 days of receipt of the
              application (48 hours where life or liberty is concerned).
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <Scale className="h-6 w-6 text-[#12345A] mb-1" />
              <CardTitle>Human-in-the-Loop AI</CardTitle>
            </CardHeader>
            <CardContent className="text-sm leading-relaxed text-slate-600">
              In this demonstration system, AI assists by categorizing queries,
              locating similar past RTIs, and drafting structured replies. It
              never sends an unapproved response or fabricates facts.
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <ShieldAlert className="h-6 w-6 text-emerald-600 mb-1" />
              <CardTitle>Demonstration Disclaimer</CardTitle>
            </CardHeader>
            <CardContent className="text-sm leading-relaxed text-slate-600">
              This portal is a software demonstration project and is not an
              official Government of India RTI portal. For real RTI filings,
              citizens should use official government portals.
            </CardContent>
          </Card>
        </div>

        <div className="mt-10 flex gap-4">
          <Link href="/register">
            <Button>Register as Citizen</Button>
          </Link>
          <Link href="/how-it-works">
            <Button variant="outline">View Workflow</Button>
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
