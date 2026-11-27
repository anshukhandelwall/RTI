import Link from 'next/link';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

const STEPS = [
  {
    step: '01',
    title: 'Citizen Submits RTI Application',
    detail:
      'Applicant fills out contact details, subject, detailed question, and optional supporting documents. A unique RTI number is generated immediately.',
  },
  {
    step: '02',
    title: 'AI Text Analysis & Categorization',
    detail:
      'Gemini AI analyzes the question and classifies it into categories such as Education, Healthcare, Transportation, Electricity, or Municipal Services.',
  },
  {
    step: '03',
    title: 'Department Identification',
    detail:
      'The system recommends the most relevant government department based on the subject matter and department responsibilities.',
  },
  {
    step: '04',
    title: 'Semantic Search on Historical RTIs',
    detail:
      'Vector embeddings compare the new query against past RTI records to surface similar questions, response summaries, and similarity scores.',
  },
  {
    step: '05',
    title: 'Structured AI Draft Generation',
    detail:
      'Gemini prepares a formal draft reply grounded in the citizen question and verified precedent. Missing data is explicitly flagged for officer verification.',
  },
  {
    step: '06',
    title: 'Officer Review & Approval',
    detail:
      'The assigned government officer reviews the AI analysis, edits the draft if needed, and chooses to approve, reject, or request additional information.',
  },
  {
    step: '07',
    title: 'Official Response Dispatched',
    detail:
      'Only after explicit officer approval is the final response published to the citizen portal and delivered via notification.',
  },
];

export default function HowItWorksPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-10">
          <Badge variant="secondary" className="mb-3">
            7-Stage Processing Pipeline
          </Badge>
          <h1 className="text-3xl font-bold text-[#12345A] sm:text-4xl">
            How the AI-Powered RTI Workflow Works
          </h1>
          <p className="mt-3 text-lg text-slate-600">
            From online submission to officer-approved official response.
          </p>
        </div>

        <div className="space-y-4">
          {STEPS.map((item) => (
            <Card key={item.step}>
              <CardHeader className="flex flex-row items-center gap-4 pb-2">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#12345A] text-sm font-bold text-[#F59E0B]">
                  {item.step}
                </span>
                <CardTitle className="text-base sm:text-lg">
                  {item.title}
                </CardTitle>
              </CardHeader>
              <CardContent className="pl-19 text-sm leading-relaxed text-slate-600">
                {item.detail}
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="mt-10 flex gap-4">
          <Link href="/register">
            <Button>Get Started</Button>
          </Link>
          <Link href="/login">
            <Button variant="outline">Sign In</Button>
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
