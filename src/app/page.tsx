import Link from 'next/link';
import {
  ArrowRight,
  BrainCircuit,
  Building2,
  CheckCircle2,
  FileSearch,
  Lock,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

const FEATURES = [
  {
    icon: BrainCircuit,
    title: 'AI Categorization & Triage',
    description:
      'Automatically classifies incoming RTI applications into domains such as Education, Healthcare, Municipal Services, and Infrastructure.',
  },
  {
    icon: Building2,
    title: 'Smart Department Routing',
    description:
      'Identifies the most relevant public authority and suggests department assignment to reduce manual routing delays.',
  },
  {
    icon: FileSearch,
    title: 'Semantic Search of Past RTIs',
    description:
      'Finds similar historical RTI questions and official responses using vector embeddings so officers have immediate precedent.',
  },
  {
    icon: Sparkles,
    title: 'AI Draft Generation',
    description:
      'Generates structured draft replies grounded in previous records. Never fabricates data and flags items requiring officer verification.',
  },
  {
    icon: ShieldCheck,
    title: 'Mandatory Officer Approval',
    description:
      'AI outputs remain strictly drafts. Only authorized Public Information Officers can edit, approve, and dispatch official responses.',
  },
  {
    icon: Lock,
    title: 'Role-Based Security & Audit',
    description:
      'Strict server-side access control for Citizens, Officers, and Super Admins with complete status history and audit trails.',
  },
];

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="border-b border-slate-200 bg-white">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
            <div className="max-w-3xl">
              <Badge variant="secondary" className="mb-4">
                Demonstration Project &bull; RTI Act 2005 Workflow
              </Badge>
              <h1 className="text-4xl font-bold tracking-tight text-[#12345A] sm:text-5xl">
                AI-Powered RTI Auto-Responder for Government Departments
              </h1>
              <p className="mt-5 text-lg leading-relaxed text-slate-600">
                A transparent, human-in-the-loop Right to Information platform.
                Citizens submit and track applications online, while Gemini AI
                assists officers with categorization, semantic precedent search,
                and draft preparation.
              </p>

              <div className="mt-8 flex flex-wrap gap-4">
                <Link href="/register">
                  <Button size="lg">
                    Submit an RTI Application
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link href="/login">
                  <Button variant="outline" size="lg">
                    Citizen / Officer Sign In
                  </Button>
                </Link>
                <Link href="/how-it-works">
                  <Button variant="ghost" size="lg">
                    How It Works
                  </Button>
                </Link>
              </div>

              <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-3 border-t border-slate-100 pt-8">
                <div className="flex items-center gap-2.5 text-sm text-slate-700">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                  <span>30-Day Statutory SLA Tracking</span>
                </div>
                <div className="flex items-center gap-2.5 text-sm text-slate-700">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                  <span>100% Officer-Approved Replies</span>
                </div>
                <div className="flex items-center gap-2.5 text-sm text-slate-700">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                  <span>End-to-End Audit Trail</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Capabilities Grid */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="mb-10 max-w-2xl">
            <h2 className="text-2xl font-bold text-[#12345A] sm:text-3xl">
              Designed for Efficiency and Accountability
            </h2>
            <p className="mt-2 text-slate-600">
              Every stage of the RTI lifecycle is structured, traceable, and
              backed by role-based access control.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <Card key={feature.title}>
                  <CardHeader>
                    <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-[#12345A]/10 text-[#12345A]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <CardTitle>{feature.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm leading-relaxed text-slate-600">
                      {feature.description}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
