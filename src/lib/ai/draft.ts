import { generateAIText } from './gemini';
import type { SimilarRTIMatch } from './semantic-search';

export async function generateRTIDraft(params: {
  rtiNumber: string;
  subject: string;
  question: string;
  summary: string;
  departmentName: string;
  similarApplications: SimilarRTIMatch[];
  attachmentNames?: string[];
}): Promise<{ draft: string; modelUsed: string }> {
  const similarContext =
    params.similarApplications.length > 0
      ? params.similarApplications
          .map(
            (s, idx) =>
              `${idx + 1}. [${s.rtiNumber}] (${s.departmentName || 'Department'}, similarity ${(s.similarityScore * 100).toFixed(1)}%)\n   Subject: ${s.subject}\n   Previous Response Summary: ${s.responseSummary}`
          )
          .join('\n')
      : 'No similar historical RTI records were found in the database.';

  const attachmentsText =
    params.attachmentNames && params.attachmentNames.length > 0
      ? params.attachmentNames.join(', ')
      : 'None';

  const prompt = `You are assisting a Public Information Officer (PIO) in an Indian government department to prepare a DRAFT response under the Right to Information (RTI) Act, 2005.

STRICT RULES:
1. This output is strictly a DRAFT for officer review. Start with "[DRAFT RESPONSE — FOR OFFICER REVIEW AND APPROVAL]".
2. Address each part of the citizen's question in clear, polite, professional English.
3. NEVER fabricate facts, statistics, dates, file numbers, financial figures, names, or legal citations.
4. Where specific department records, figures, or verification are required and not available in the context below, explicitly write: "[OFFICER VERIFICATION REQUIRED: <what the officer must verify or insert>]".
5. Use the similar historical RTI records only as structural/contextual reference if relevant.

Application Number: ${params.rtiNumber}
Identified Department: ${params.departmentName}
Subject: ${params.subject}
AI Summary: ${params.summary}
Supporting Documents Attached by Citizen: ${attachmentsText}

Citizen's Original RTI Question:
${params.question}

Similar Historical RTI Records:
${similarContext}

Write the structured draft response now.`;

  const { text, modelUsed } = await generateAIText({ prompt });
  return { draft: text, modelUsed };
}
