import { aiProvider, AIProviderError, sanitizePromptInput } from './aiProvider';
import { db } from '../../models/db';
import { ClarificationTurn, ProjectBrief } from '../../types';
import { config } from '../../config';

function logUsageFailure(feature: string, userId?: string, model = config.aiModel) {
  db.logAIUsage({
    userId,
    feature,
    provider: 'gemini',
    model,
    inputTokens: 0,
    outputTokens: 0,
    estimatedCost: 0,
    durationMs: 0,
    success: false,
  });
}

export const aiService = {
  // --- 0. VOICE TRANSCRIPTION (Gemini 3.5 Transcribe) ---
  async transcribeIntakeAudio(
    audioBuffer: Buffer,
    mimeType: string,
    languageHint?: string,
    userId?: string
  ) {
    try {
      const res = await aiProvider.transcribeAudio(audioBuffer, mimeType, languageHint);
      db.logAIUsage({
        userId,
        feature: 'VOICE_TRANSCRIPTION',
        provider: res.provider,
        model: res.model,
        inputTokens: res.inputTokens,
        outputTokens: res.outputTokens,
        estimatedCost: res.inputTokens * 0.0000002 + res.outputTokens * 0.0000006,
        durationMs: res.durationMs,
        success: true,
      });
      return res.result;
    } catch (err) {
      logUsageFailure('VOICE_TRANSCRIPTION', userId, config.aiTranscribeModel);
      throw err;
    }
  },

  // --- 0B. VOICE/TEXT INTAKE TO STRUCTURED PROJECT BRIEF ---
  async generateProjectBriefFromIntake(
    transcript: string,
    referenceContext: string,
    userId?: string
  ): Promise<{ aiSummary: string; brief: ProjectBrief; nextQuestion: string | null; fieldTargeted: string | null }> {
    const sanitizedTranscript = sanitizePromptInput(transcript);
    const sanitizedContext = referenceContext ? sanitizePromptInput(referenceContext) : 'None provided.';

    const schema = `{
      "aiSummary": "string (concise 2-4 sentence executive summary of what the customer asked for)",
      "nextQuestion": "string | null (ONE single concise follow-up question to clarify the highest-priority missing detail, or null if the brief is sufficiently clear)",
      "fieldTargeted": "string | null (the ProjectBrief field name targeted by nextQuestion)",
      "brief": {
        "projectTitle": "string",
        "projectCategory": "string",
        "projectType": "string (e.g. Web App, Mobile App, AI Automation, UI/UX Design, E-Commerce)",
        "businessObjective": "string",
        "problemBeingSolved": "string",
        "targetAudience": "string",
        "desiredPlatform": "string | null",
        "functionalRequirements": ["string"],
        "technicalRequirements": ["string"],
        "mainFeatures": ["string"],
        "optionalFeatures": ["string"],
        "uiUxExpectations": "string | null",
        "thirdPartyIntegrations": ["string"],
        "requiredDeliverables": ["string"],
        "requiredTechnicalSkills": ["string"],
        "preferredTechnologies": ["string"],
        "budgetMin": "number | null",
        "budgetMax": "number | null",
        "currency": "string | null (INR or USD)",
        "expectedDeadline": "string | null",
        "estimatedDuration": "string | null",
        "projectUrgency": "'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' | null",
        "maintenanceRequirements": "string | null",
        "dependencies": ["string"],
        "referenceLinks": ["string"],
        "acceptanceCriteria": ["string"],
        "successCriteria": ["string"],
        "risksAndConstraints": ["string"],
        "unansweredQuestions": ["string"],
        "confidenceByField": { "projectTitle": 0.9 },
        "assumptionsRequiringConfirmation": ["string"]
      }
    }`;

    const prompt = `Analyze the customer's project requirements below and produce a complete, structured Project Brief for DDS Expo AI.

Customer Requirement Transcript:
${sanitizedTranscript}

Reference Links / Attachments Context:
${sanitizedContext}

Strict Accuracy Rules:
1. NEVER invent, guess, or fabricate budgets, deadlines, payment terms, metrics, or features not clearly stated by the customer.
2. If budgetMin/budgetMax/expectedDeadline/desiredPlatform/uiUxExpectations are not mentioned, keep them strictly null and list them in unansweredQuestions.
3. Extract clean canonical technical skills when implied by the product (e.g. web dashboard + authentication), and note any implicit technical suggestions under assumptionsRequiringConfirmation.
4. Generate at most ONE clear, polite conversational clarifying question (nextQuestion) targeting the most important gap.`;

    try {
      const res = await aiProvider.generateStructuredOutput<{
        aiSummary: string;
        nextQuestion: string | null;
        fieldTargeted: string | null;
        brief: ProjectBrief;
      }>(
        prompt,
        schema,
        'You are the DDS Expo AI Project Consultant. Translate customer voice and text requirements accurately into structured specifications without fabricating details.'
      );

      db.logAIUsage({
        userId,
        feature: 'INTAKE_BRIEF_GENERATION',
        provider: res.provider,
        model: res.model,
        inputTokens: res.inputTokens,
        outputTokens: res.outputTokens,
        estimatedCost: res.inputTokens * 0.00000015 + res.outputTokens * 0.0000006,
        durationMs: res.durationMs,
        success: true,
      });

      return res.result;
    } catch (err) {
      logUsageFailure('INTAKE_BRIEF_GENERATION', userId);
      throw err;
    }
  },

  // --- 0C. CONVERSATIONAL CLARIFICATION LOOP (ONE QUESTION AT A TIME) ---
  async clarifyIntakeBrief(
    currentBrief: ProjectBrief,
    transcript: string,
    history: ClarificationTurn[],
    clientAnswer: string,
    userId?: string
  ): Promise<{
    aiSummary: string;
    brief: ProjectBrief;
    nextQuestion: string | null;
    fieldTargeted: string | null;
    readyForConfirmation: boolean;
  }> {
    const historyText = history
      .map((t) => `${t.role === 'assistant' ? 'DDS Expo AI' : 'Client'}: ${t.message}`)
      .join('\n');

    const schema = `{
      "aiSummary": "string",
      "nextQuestion": "string | null (ONE single concise follow-up question, or null if sufficient information has been gathered)",
      "fieldTargeted": "string | null",
      "readyForConfirmation": "boolean",
      "brief": {
        "projectTitle": "string",
        "projectCategory": "string",
        "projectType": "string",
        "businessObjective": "string",
        "problemBeingSolved": "string",
        "targetAudience": "string",
        "desiredPlatform": "string | null",
        "functionalRequirements": ["string"],
        "technicalRequirements": ["string"],
        "mainFeatures": ["string"],
        "optionalFeatures": ["string"],
        "uiUxExpectations": "string | null",
        "thirdPartyIntegrations": ["string"],
        "requiredDeliverables": ["string"],
        "requiredTechnicalSkills": ["string"],
        "preferredTechnologies": ["string"],
        "budgetMin": "number | null",
        "budgetMax": "number | null",
        "currency": "string | null",
        "expectedDeadline": "string | null",
        "estimatedDuration": "string | null",
        "projectUrgency": "'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' | null",
        "maintenanceRequirements": "string | null",
        "dependencies": ["string"],
        "referenceLinks": ["string"],
        "acceptanceCriteria": ["string"],
        "successCriteria": ["string"],
        "risksAndConstraints": ["string"],
        "unansweredQuestions": ["string"],
        "confidenceByField": { "projectTitle": 0.95 },
        "assumptionsRequiringConfirmation": ["string"]
      }
    }`;

    const prompt = `Continue the DDS Expo AI client intake clarification conversation.

Original Transcript:
${sanitizePromptInput(transcript)}

Current Brief JSON:
${JSON.stringify(currentBrief)}

Conversation History:
${sanitizePromptInput(historyText)}

Latest Client Answer:
${sanitizePromptInput(clientAnswer)}

Rules:
1. Incorporate the client's latest answer into the ProjectBrief accurately. Preserve all previously confirmed details unless modified.
2. NEVER invent budget numbers, deadlines, or features the client has not stated.
3. Ask ONLY ONE concise follow-up question in nextQuestion if an essential field (desiredPlatform, core features, budget range, timeline/urgency, or deliverables) is still missing; otherwise set nextQuestion to null and readyForConfirmation to true.`;

    try {
      const res = await aiProvider.generateStructuredOutput<any>(
        prompt,
        schema,
        'You are the DDS Expo AI Project Consultant conducting a crisp, friendly one-question-at-a-time intake clarification.'
      );

      db.logAIUsage({
        userId,
        feature: 'INTAKE_CLARIFICATION',
        provider: res.provider,
        model: res.model,
        inputTokens: res.inputTokens,
        outputTokens: res.outputTokens,
        estimatedCost: res.inputTokens * 0.00000015 + res.outputTokens * 0.0000006,
        durationMs: res.durationMs,
        success: true,
      });

      return res.result;
    } catch (err) {
      logUsageFailure('INTAKE_CLARIFICATION', userId);
      throw err;
    }
  },

  // --- 1. AI PROJECT CREATOR ---
  async createProjectWithAI(prompt: string, sellerId?: string) {
    const sanitized = sanitizePromptInput(prompt);
    const schemaInstructions = `{
      "title": "string",
      "description": "string (with markdown sections: ### Overview, ### Key Requirements, ### Deliverables, ### Scope & Timeline)",
      "categoryId": "string (one of: cat-1, cat-2, cat-3, cat-4, cat-5)",
      "categoryName": "string",
      "subcategoryName": "string",
      "skills": ["string"],
      "budgetType": "fixed" | "hourly",
      "budgetMin": number,
      "budgetMax": number,
      "fixedAmount": number,
      "duration": "string",
      "scope": "Small" | "Medium" | "Large",
      "experienceLevel": "Entry" | "Intermediate" | "Expert",
      "budgetGuidance": "string",
      "timelineMilestones": [
        { "title": "string", "durationDays": number, "estimatedCost": number }
      ]
    }`;

    const promptText = `A client wants to create a project on DDS Expo AI with this description:\n${sanitized}\n\nGenerate a structured, enterprise-ready project draft with clear requirements and milestone breakdown.`;

    try {
      const res = await aiProvider.generateStructuredOutput<any>(
        promptText,
        schemaInstructions,
        'You are DDS Expo AI Project Architect. Always produce structured, accurate project drafts adhering strictly to the JSON schema.'
      );

      db.logAIUsage({
        userId: sellerId,
        feature: 'CREATE_PROJECT',
        provider: res.provider,
        model: res.model,
        inputTokens: res.inputTokens,
        outputTokens: res.outputTokens,
        estimatedCost: res.inputTokens * 0.00000015 + res.outputTokens * 0.0000006,
        durationMs: res.durationMs,
        success: true,
      });

      return res.result;
    } catch (err) {
      logUsageFailure('CREATE_PROJECT', sellerId);
      throw err;
    }
  },

  // --- 2. AI SKILL EXTRACTION ---
  async extractSkills(content: string, userId?: string) {
    const sanitized = sanitizePromptInput(content);
    const schema = `{"skills": ["string"]}`;
    const prompt = `Identify the top 4-8 technical or domain skills required for this job description:\n${sanitized}`;

    try {
      const res = await aiProvider.generateStructuredOutput<{ skills: string[] }>(
        prompt,
        schema,
        'Extract only established industry skills and technologies.'
      );

      db.logAIUsage({
        userId,
        feature: 'EXTRACT_SKILLS',
        provider: res.provider,
        model: res.model,
        inputTokens: res.inputTokens,
        outputTokens: res.outputTokens,
        estimatedCost: 0.0001,
        durationMs: res.durationMs,
        success: true,
      });

      return res.result.skills || [];
    } catch (err) {
      logUsageFailure('EXTRACT_SKILLS', userId);
      throw err;
    }
  },

  // --- 3. REQUIREMENT ANALYSIS & QUALITY SCORE ---
  async analyzeRequirements(description: string, userId?: string) {
    const sanitized = sanitizePromptInput(description);
    const schema = `{
      "score": number (0-100),
      "clarity": "POOR" | "FAIR" | "GOOD" | "EXCELLENT",
      "suggestions": ["string"],
      "missingElements": ["string"]
    }`;

    const prompt = `Analyze this project requirement description for completeness, clarity, deliverables, and timeline clarity:\n${sanitized}`;

    try {
      const res = await aiProvider.generateStructuredOutput<{
        score: number;
        clarity: string;
        suggestions: string[];
        missingElements: string[];
      }>(prompt, schema);

      db.logAIUsage({
        userId,
        feature: 'ANALYZE_REQUIREMENTS',
        provider: res.provider,
        model: res.model,
        inputTokens: res.inputTokens,
        outputTokens: res.outputTokens,
        estimatedCost: 0.0002,
        durationMs: res.durationMs,
        success: true,
      });

      return res.result;
    } catch (err) {
      logUsageFailure('ANALYZE_REQUIREMENTS', userId);
      throw err;
    }
  },

  // --- 4. PROPOSAL WRITER & IMPROVER ---
  async improveProposal(
    data: {
      projectTitle: string;
      projectDescription: string;
      currentCoverLetter: string;
      freelancerSkills: string[];
    },
    freelancerId?: string
  ) {
    const prompt = `A developer wants to refine their proposal for this project:
Project Title: ${data.projectTitle}
Project Description: ${sanitizePromptInput(data.projectDescription)}
Developer Skills: ${data.freelancerSkills.join(', ')}
Draft Proposal:
${sanitizePromptInput(data.currentCoverLetter)}

Generate an improved, persuasive, professional proposal that highlights relevant experience, demonstrates understanding of the project goals, outlines a concrete milestone delivery approach, and proposes relevant technical clarification questions. DO NOT invent false past clients or unearned credentials.`;

    try {
      const res = await aiProvider.generateText(
        prompt,
        'You are DDS Expo AI Proposal Coach. Produce crisp, tailored client proposals.'
      );

      db.logAIUsage({
        userId: freelancerId,
        feature: 'IMPROVE_PROPOSAL',
        provider: res.provider,
        model: res.model,
        inputTokens: res.inputTokens,
        outputTokens: res.outputTokens,
        estimatedCost: 0.0004,
        durationMs: res.durationMs,
        success: true,
      });

      return { improvedProposal: res.result };
    } catch (err) {
      logUsageFailure('IMPROVE_PROPOSAL', freelancerId);
      throw err;
    }
  },

  // --- 5. PROPOSAL QUALITY CHECK ---
  async checkProposalQuality(
    data: {
      projectDescription: string;
      coverLetter: string;
      bidAmount: number;
    },
    freelancerId?: string
  ) {
    const schema = `{
      "score": number (0-100),
      "tone": "string",
      "clarity": "string",
      "suggestions": ["string"],
      "recommendedQuestions": ["string"]
    }`;

    const prompt = `Evaluate the quality of this proposal against the project requirements:
Project: ${sanitizePromptInput(data.projectDescription)}
Proposal: ${sanitizePromptInput(data.coverLetter)}
Bid: ₹${data.bidAmount}`;

    try {
      const res = await aiProvider.generateStructuredOutput<any>(prompt, schema);

      db.logAIUsage({
        userId: freelancerId,
        feature: 'CHECK_PROPOSAL_QUALITY',
        provider: res.provider,
        model: res.model,
        inputTokens: res.inputTokens,
        outputTokens: res.outputTokens,
        estimatedCost: 0.0002,
        durationMs: res.durationMs,
        success: true,
      });

      return res.result;
    } catch (err) {
      logUsageFailure('CHECK_PROPOSAL_QUALITY', freelancerId);
      throw err;
    }
  },

  // --- 6. PROFILE IMPROVER ---
  async improveProfile(
    data: {
      role: string;
      currentTitle: string;
      bio: string;
      skills: string[];
    },
    userId?: string
  ) {
    const schema = `{
      "suggestedTitle": "string",
      "polishedBio": "string",
      "topHighlights": ["string"]
    }`;

    const prompt = `Refine this developer profile for maximum client trust without inventing unverified claims:
Title: ${data.currentTitle}
Current Bio: ${sanitizePromptInput(data.bio)}
Skills: ${data.skills.join(', ')}`;

    try {
      const res = await aiProvider.generateStructuredOutput<any>(prompt, schema);

      db.logAIUsage({
        userId,
        feature: 'IMPROVE_PROFILE',
        provider: res.provider,
        model: res.model,
        inputTokens: res.inputTokens,
        outputTokens: res.outputTokens,
        estimatedCost: 0.0002,
        durationMs: res.durationMs,
        success: true,
      });

      return res.result;
    } catch (err) {
      logUsageFailure('IMPROVE_PROFILE', userId);
      throw err;
    }
  },

  // --- 7. FREELANCER MATCH EXPLANATION ---
  async explainFreelancerMatch(project: any, freelancer: any) {
    const prompt = `Explain in 3 factual bullet points why this developer fits the project based ONLY on the verified records provided below (never invent unprovided ratings or numbers):
Project: ${project.title} (${(project.skills || []).join(', ')})
Developer: ${freelancer.name} - ${freelancer.title} (Verified Rating: ${freelancer.rating}/5, Completed DDS Projects: ${freelancer.completedProjects}, Skills: ${(freelancer.skills || []).join(', ')})`;

    const schema = `{"reasons": ["string"]}`;
    try {
      const res = await aiProvider.generateStructuredOutput<{ reasons: string[] }>(prompt, schema);
      return res.result.reasons || [];
    } catch (err) {
      if (err instanceof AIProviderError) throw err;
      throw err;
    }
  },

  // --- 8. NATURAL LANGUAGE JOB SEARCH ---
  async parseNaturalLanguageSearch(query: string) {
    const schema = `{
      "keywords": "string",
      "skills": ["string"],
      "minBudget": number,
      "maxBudget": number,
      "isRemote": boolean,
      "category": "string",
      "explanation": "string"
    }`;

    const prompt = `Convert this natural-language project search query into structured marketplace filters:\n${sanitizePromptInput(query)}`;
    const res = await aiProvider.generateStructuredOutput<any>(prompt, schema);
    return res.result;
  },

  // --- 9. AI SUPPORT ASSISTANT WITH FAQ KNOWLEDGE BASE ---
  async supportAssistant(query: string, userId?: string) {
    const faqs = db.listFAQs();
    const faqContext = faqs.map((f) => `Q: ${f.question}\nA: ${f.answer}`).join('\n\n');

    const prompt = `A user has asked a question to the DDS Expo AI Support Desk:
"${sanitizePromptInput(query)}"

Here is the official DDS Expo AI approved knowledge base:
${faqContext}

Instructions:
1. Answer accurately based ONLY on the approved knowledge base.
2. If the user asks about releasing escrow payments, disputes, account bans, or identity verification approval, inform them that financial and safety operations require human agent assistance and set escalateToHuman to true.
3. Output JSON with fields: { "answer": "string", "escalateToHuman": boolean, "suggestedCategory": "BILLING" | "ACCOUNT" | "TECHNICAL" | "POLICY" }`;

    const schema = `{"answer": "string", "escalateToHuman": boolean, "suggestedCategory": "string"}`;
    try {
      const res = await aiProvider.generateStructuredOutput<any>(prompt, schema);

      db.logAIUsage({
        userId,
        feature: 'SUPPORT_ASSISTANT',
        provider: res.provider,
        model: res.model,
        inputTokens: res.inputTokens,
        outputTokens: res.outputTokens,
        estimatedCost: 0.0003,
        durationMs: res.durationMs,
        success: true,
      });

      return res.result;
    } catch (err) {
      logUsageFailure('SUPPORT_ASSISTANT', userId);
      throw err;
    }
  },

  // --- 10. AI DISPUTE & MODERATION SUMMARY ---
  async summarizeDispute(disputeId: string, adminId?: string) {
    const dispute = db.findDisputeById(disputeId);
    if (!dispute) throw new Error('Dispute not found');

    const contract = db.findContractById(dispute.contractId);
    const project = db.findProjectById(dispute.projectId);

    const prompt = `Summarize this marketplace dispute for an independent human administrator arbitrator:
Dispute ID: ${dispute.id}
Project: ${project?.title || 'Unknown'}
Contract Total: ${contract?.totalBudget || contract?.totalAmount || 0} ${dispute.currency}
Disputed Amount: ${dispute.disputedAmount ?? dispute.amount} ${dispute.currency}
Reason: ${dispute.reason}
Claim: ${sanitizePromptInput(dispute.description)}
Evidence Items: ${dispute.evidence.length} files attached

Instructions:
Produce an objective summary with:
- Project Context
- Claims & Disputed Amounts
- Neutral factual assessment
- Potential resolution options (e.g. Full Release, Partial Refund, Split)
Note: Clearly label that human admin review is mandatory.`;

    const schema = `{
      "summary": "string",
      "facts": ["string"],
      "recommendedOptions": ["string"],
      "requiresHumanReview": true
    }`;

    try {
      const res = await aiProvider.generateStructuredOutput<any>(prompt, schema);

      db.logAIUsage({
        userId: adminId,
        feature: 'DISPUTE_SUMMARY',
        provider: res.provider,
        model: res.model,
        inputTokens: res.inputTokens,
        outputTokens: res.outputTokens,
        estimatedCost: 0.0005,
        durationMs: res.durationMs,
        success: true,
      });

      return res.result;
    } catch (err) {
      logUsageFailure('DISPUTE_SUMMARY', adminId);
      throw err;
    }
  },
};
