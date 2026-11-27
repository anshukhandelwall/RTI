import { z } from 'zod';
import { generateStructuredJSON } from './gemini';

export interface DepartmentCandidate {
  id: string;
  name: string;
  code: string;
  description?: string;
  categories: string[];
}

const departmentOutputSchema = z.object({
  suggestedDepartmentId: z.string().nullable(),
  confidenceScore: z.number().min(0).max(1),
  explanation: z.string().trim().min(5).max(500),
});

export interface DepartmentIdentificationResult {
  suggestedDepartmentId?: string;
  suggestedDepartmentName: string;
  confidenceScore: number;
  explanation: string;
  manualReviewRequired: boolean;
}

const LOW_CONFIDENCE_THRESHOLD = 0.65;

export async function identifyDepartment(params: {
  subject: string;
  question: string;
  category: string;
  keywords: string[];
  selectedDepartmentId?: string;
  departments: DepartmentCandidate[];
}): Promise<DepartmentIdentificationResult> {
  if (params.departments.length === 0) {
    return {
      suggestedDepartmentName: 'Unassigned — No Departments Configured',
      confidenceScore: 0,
      explanation:
        'No active departments exist in the database. Manual officer review is required.',
      manualReviewRequired: true,
    };
  }

  const departmentListText = params.departments
    .map(
      (d) =>
        `- ID: "${d.id}" | Name: "${d.name}" (${d.code}) | Categories: [${d.categories.join(', ')}] | Description: ${d.description || 'N/A'}`
    )
    .join('\n');

  const selectedDept = params.selectedDepartmentId
    ? params.departments.find((d) => d.id === params.selectedDepartmentId)
    : undefined;

  const prompt = `You are an Indian government RTI routing assistant.
Select the SINGLE most relevant department from the provided list ONLY. Never invent a department ID or name.
If none of the departments clearly match, set "suggestedDepartmentId" to null and give a low confidenceScore (< 0.5).

Available Departments:
${departmentListText}

RTI Subject: ${params.subject}
RTI Question: ${params.question}
Predicted Category: ${params.category}
Keywords: ${params.keywords.join(', ')}
Citizen Pre-Selected Department: ${selectedDept ? `${selectedDept.name} (${selectedDept.id})` : 'None'}

Return ONLY valid JSON:
{
  "suggestedDepartmentId": "<exact ID from list or null>",
  "confidenceScore": <number between 0 and 1>,
  "explanation": "<short reason for this department recommendation>"
}`;

  const { data } = await generateStructuredJSON({
    prompt,
    schema: departmentOutputSchema,
  });

  const matched = data.suggestedDepartmentId
    ? params.departments.find((d) => d.id === data.suggestedDepartmentId)
    : undefined;

  if (!matched) {
    return {
      suggestedDepartmentName: 'Unclear — Manual Review Required',
      confidenceScore: Math.min(data.confidenceScore, 0.4),
      explanation:
        data.explanation ||
        'No department from the database matched with sufficient confidence.',
      manualReviewRequired: true,
    };
  }

  const manualReviewRequired = data.confidenceScore < LOW_CONFIDENCE_THRESHOLD;

  return {
    suggestedDepartmentId: matched.id,
    suggestedDepartmentName: matched.name,
    confidenceScore: data.confidenceScore,
    explanation: data.explanation,
    manualReviewRequired,
  };
}
