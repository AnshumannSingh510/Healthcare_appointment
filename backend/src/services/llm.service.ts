import { GoogleGenerativeAI } from '@google/generative-ai';
import { config } from '../config/env';
import { PreVisitAnalysisResult, PostVisitAnalysisResult, PrescriptionItem } from '../types';

export class LLMService {
  private static genAI: GoogleGenerativeAI | null = config.geminiApiKey
    ? new GoogleGenerativeAI(config.geminiApiKey)
    : null;

  /**
   * Pre-visit summary generation
   * Prompt: "Analyse these symptoms and return: urgency level (Low / Medium / High), chief complaint, and three suggested questions for the doctor. Symptoms: <symptoms>"
   */
  static async generatePreVisitSummary(
    symptoms: string,
    metadata?: { duration?: string; severity?: string; allergies?: string; priorTreatments?: string }
  ): Promise<PreVisitAnalysisResult> {
    const fullSymptomText = [
      symptoms,
      metadata?.duration ? `Duration: ${metadata.duration}` : '',
      metadata?.severity ? `Reported Severity: ${metadata.severity}` : '',
      metadata?.allergies ? `Known Allergies: ${metadata.allergies}` : '',
      metadata?.priorTreatments ? `Prior Treatments: ${metadata.priorTreatments}` : '',
    ]
      .filter(Boolean)
      .join('. ');

    if (!this.genAI || !config.geminiApiKey) {
      console.log('[LLMService] No API key configured. Using resilient Clinical Rule-Based Triage engine.');
      return this.fallbackPreVisitAnalysis(fullSymptomText);
    }

    try {
      const model = this.genAI.getGenerativeModel({ model: config.llmModel });

      const prompt = `You are an expert clinical triage AI assistant for a medical clinic.
Analyze the following patient symptoms and return a JSON object with:
1. "urgencyLevel": strictly one of "Low", "Medium", or "High"
2. "chiefComplaint": a concise, 1-2 sentence clinical summary of the main problem
3. "suggestedQuestions": an array of exactly 3 relevant diagnostic questions the doctor should ask during the visit
4. "clinicalObservations": a brief 1-2 sentence observation note for the doctor

Symptoms: ${fullSymptomText}

Respond ONLY with valid JSON in this exact structure without markdown formatting or code blocks:
{
  "urgencyLevel": "Low" | "Medium" | "High",
  "chiefComplaint": "...",
  "suggestedQuestions": ["...", "...", "..."],
  "clinicalObservations": "..."
}`;

      const response = await model.generateContent(prompt);
      const text = response.response.text().trim();
      const cleanedJson = text.replace(/```json/gi, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(cleanedJson);

      const urgency = (parsed.urgencyLevel || 'MEDIUM').toUpperCase();
      const validatedUrgency: 'LOW' | 'MEDIUM' | 'HIGH' =
        urgency === 'HIGH' ? 'HIGH' : urgency === 'LOW' ? 'LOW' : 'MEDIUM';

      return {
        urgencyLevel: validatedUrgency,
        chiefComplaint: parsed.chiefComplaint || 'Patient presented with non-specific symptoms.',
        suggestedQuestions: Array.isArray(parsed.suggestedQuestions) && parsed.suggestedQuestions.length > 0
          ? parsed.suggestedQuestions.slice(0, 3)
          : [
              'When did the symptoms first manifest and have they worsened?',
              'Are there any aggravating or relieving factors?',
              'Have you taken any over-the-counter medications for this?',
            ],
        clinicalObservations: parsed.clinicalObservations || 'Standard clinical review recommended.',
        rawResponse: text,
      };
    } catch (error: any) {
      console.warn('[LLMService] LLM API call failed or timed out. Gracefully falling back to rule engine.', error.message);
      return this.fallbackPreVisitAnalysis(fullSymptomText);
    }
  }

  /**
   * Post-visit summary generation
   * Prompt: "Convert these clinical notes into a patient-friendly summary with medication schedule and follow-up steps: <notes>"
   */
  static async generatePostVisitSummary(
    clinicalNotes: string,
    diagnosis?: string,
    prescriptions?: PrescriptionItem[],
    followUpDate?: string
  ): Promise<PostVisitAnalysisResult> {
    const rxDetails = (prescriptions || [])
      .map(
        (rx, idx) =>
          `${idx + 1}. ${rx.medicationName} (${rx.dosage}) - Frequency: ${rx.frequency}, Timing: ${rx.timing}, Duration: ${rx.durationDays} days. Instructions: ${rx.instructions || 'None'}`
      )
      .join('\n');

    const fullClinicalData = `
Diagnosis: ${diagnosis || 'Clinical evaluation completed'}
Doctor's Clinical Notes: ${clinicalNotes}
Prescribed Medications:
${rxDetails || 'No new medications prescribed.'}
Follow-up Date: ${followUpDate || 'As needed'}
`.trim();

    if (!this.genAI || !config.geminiApiKey) {
      console.log('[LLMService] No API key configured. Using resilient Post-Visit Formatting engine.');
      return this.fallbackPostVisitAnalysis(clinicalNotes, diagnosis, prescriptions, followUpDate);
    }

    try {
      const model = this.genAI.getGenerativeModel({ model: config.llmModel });

      const prompt = `You are a compassionate medical communicator.
Convert the following clinical notes and prescription data into an empowering, patient-friendly visit summary that is easy to understand, clear, and reassuring.

Clinical Details:
${fullClinicalData}

Return a valid JSON object with the following keys:
1. "patientFriendlySummary": A warm, easy-to-understand explanation of their condition and visit outcomes in plain English (2-3 paragraphs).
2. "lifestyleDietAdvice": An array of 3-4 actionable lifestyle, diet, hydration, or resting recommendations.
3. "medicationScheduleNotes": Clear instructions on how and when to take their medicines safely.
4. "followUpInstructions": What they should do next and when to see the doctor again.
5. "warningSignsToSeekCare": An array of 2-3 'red flag' symptoms that should prompt them to contact emergency or the clinic immediately.

Respond ONLY with valid JSON without markdown wrapping:
{
  "patientFriendlySummary": "...",
  "lifestyleDietAdvice": ["...", "..."],
  "medicationScheduleNotes": "...",
  "followUpInstructions": "...",
  "warningSignsToSeekCare": ["...", "..."]
}`;

      const response = await model.generateContent(prompt);
      const text = response.response.text().trim();
      const cleanedJson = text.replace(/```json/gi, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(cleanedJson);

      return {
        patientFriendlySummary: parsed.patientFriendlySummary || 'Thank you for your visit today. Please follow the prescribed care plan.',
        lifestyleDietAdvice: Array.isArray(parsed.lifestyleDietAdvice) ? parsed.lifestyleDietAdvice : ['Get plenty of rest', 'Stay hydrated'],
        medicationScheduleNotes: parsed.medicationScheduleNotes || 'Take medications as instructed on the prescription labels.',
        followUpInstructions: parsed.followUpInstructions || (followUpDate ? `Follow up on ${followUpDate}.` : 'Schedule a follow-up if symptoms persist.'),
        warningSignsToSeekCare: Array.isArray(parsed.warningSignsToSeekCare) ? parsed.warningSignsToSeekCare : ['High persistent fever', 'Difficulty breathing'],
        rawResponse: text,
      };
    } catch (error: any) {
      console.warn('[LLMService] Post-visit LLM failed. Gracefully falling back to rule engine.', error.message);
      return this.fallbackPostVisitAnalysis(clinicalNotes, diagnosis, prescriptions, followUpDate);
    }
  }

  /**
   * Resilient Fallback Engine for Pre-visit Triage
   */
  private static fallbackPreVisitAnalysis(symptomsText: string): PreVisitAnalysisResult {
    const lower = symptomsText.toLowerCase();

    // High urgency triggers
    const highUrgencyKeywords = [
      'chest pain', 'shortness of breath', 'difficulty breathing', 'severe bleeding',
      'sudden numbness', 'slurred speech', 'unconscious', 'fainting', 'severe head trauma',
      'suicidal', 'anaphylaxis', 'choking', 'convulsion', 'seizure', 'severe palpitations',
      'severe burn', 'vomiting blood', 'loss of vision',
    ];

    // Medium urgency triggers
    const mediumUrgencyKeywords = [
      'fever', 'high temperature', 'persistent cough', 'vomiting', 'diarrhea',
      'abdominal pain', 'earache', 'joint swelling', 'spreading rash', 'migraine',
      'dizziness', 'asthma', 'infection', 'urinary pain', 'sprain', 'fracture',
    ];

    let urgencyLevel: 'LOW' | 'MEDIUM' | 'HIGH' = 'LOW';
    if (highUrgencyKeywords.some((kw) => lower.includes(kw))) {
      urgencyLevel = 'HIGH';
    } else if (mediumUrgencyKeywords.some((kw) => lower.includes(kw))) {
      urgencyLevel = 'MEDIUM';
    }

    // Chief complaint extraction
    const cleanComplaint = symptomsText.split('.')[0].trim();
    const chiefComplaint = cleanComplaint.length > 5
      ? `Patient reports: ${cleanComplaint}.`
      : `Patient presented with general symptoms: ${symptomsText.slice(0, 100)}.`;

    // Dynamic suggested diagnostic questions based on keyword matching
    const suggestedQuestions: string[] = [];

    if (lower.includes('pain') || lower.includes('ache') || lower.includes('sore')) {
      suggestedQuestions.push('On a scale of 1 to 10, how severe is the pain and does it radiate anywhere?');
    }
    if (lower.includes('fever') || lower.includes('temperature') || lower.includes('chills')) {
      suggestedQuestions.push('Have you measured your body temperature and have you experienced chills or night sweats?');
    }
    if (lower.includes('cough') || lower.includes('throat') || lower.includes('breath')) {
      suggestedQuestions.push('Is the cough dry or productive, and are you experiencing any wheezing or chest tightness?');
    }
    if (lower.includes('stomach') || lower.includes('nausea') || lower.includes('vomit') || lower.includes('diarrhea')) {
      suggestedQuestions.push('Are you able to keep liquids down, and have you noticed any changes in appetite or bowel habits?');
    }
    if (lower.includes('rash') || lower.includes('skin') || lower.includes('itch')) {
      suggestedQuestions.push('When did the skin changes first appear, and have you been exposed to new soaps, foods, or detergents?');
    }

    // Fill remaining questions up to 3 with general high-yield clinical questions
    if (suggestedQuestions.length < 1) {
      suggestedQuestions.push('When did these symptoms first begin, and have they been constant or intermittent?');
    }
    if (suggestedQuestions.length < 2) {
      suggestedQuestions.push('Have you noticed any triggers that make your symptoms worse or better?');
    }
    if (suggestedQuestions.length < 3) {
      suggestedQuestions.push('Are you currently taking any prescription medications or over-the-counter supplements?');
    }

    return {
      urgencyLevel,
      chiefComplaint,
      suggestedQuestions: suggestedQuestions.slice(0, 3),
      clinicalObservations: `Rule-based triage evaluation: ${urgencyLevel} priority assessment based on reported symptom profile.`,
    };
  }

  /**
   * Resilient Fallback Engine for Post-visit Summary
   */
  private static fallbackPostVisitAnalysis(
    clinicalNotes: string,
    diagnosis?: string,
    prescriptions?: PrescriptionItem[],
    followUpDate?: string
  ): PostVisitAnalysisResult {
    const diagText = diagnosis ? `Diagnosis: ${diagnosis}. ` : '';
    const patientFriendlySummary = `During your consultation today, your doctor evaluated your health condition. ${diagText}${clinicalNotes}. Please review the treatment recommendations below and adhere closely to your prescription schedule for the best recovery.`;

    const lifestyleDietAdvice: string[] = [
      'Ensure adequate restorative rest and stay well-hydrated throughout the day.',
      'Maintain a balanced, nutritious diet and avoid strenuous physical exertion if feeling fatigued.',
      'Monitor your symptoms closely and maintain regular daily medication logs.',
    ];

    let medicationScheduleNotes = 'No active prescriptions recorded for this visit.';
    if (prescriptions && prescriptions.length > 0) {
      const rxLines = prescriptions.map(
        (rx) => `• ${rx.medicationName} (${rx.dosage}): Take ${rx.frequency} (${rx.timing}) for ${rx.durationDays} days. ${rx.instructions ? `Note: ${rx.instructions}` : ''}`
      );
      medicationScheduleNotes = `Please take your prescribed medicines exactly as indicated:\n${rxLines.join('\n')}`;
    }

    const followUpInstructions = followUpDate
      ? `Your follow-up visit is scheduled for ${followUpDate}. If your symptoms improve earlier or worsen, reach out to the clinic.`
      : 'Please contact the clinic to schedule a follow-up if your symptoms do not improve within 3 to 5 days.';

    const warningSignsToSeekCare = [
      'Sudden shortness of breath, severe chest discomfort, or dizziness.',
      'Spiking fever above 102°F (38.9°C) that does not respond to medication.',
      'Severe allergic reactions including facial swelling, hives, or difficulty swallowing.',
    ];

    return {
      patientFriendlySummary,
      lifestyleDietAdvice,
      medicationScheduleNotes,
      followUpInstructions,
      warningSignsToSeekCare,
    };
  }
}
