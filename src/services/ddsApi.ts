const TOKEN_KEY = 'ddsexpo_token';

function getHeaders(isJson = true): Record<string, string> {
  const token = localStorage.getItem(TOKEN_KEY);
  const headers: Record<string, string> = {};
  if (isJson) headers['Content-Type'] = 'application/json';
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return headers;
}

async function handleJson<T = any>(res: Response): Promise<T> {
  const json = await res.json();
  if (!res.ok || !json.success) {
    const err = new Error(json.message || 'Request failed') as Error & { code?: string; status?: number };
    err.code = json.code;
    err.status = res.status;
    throw err;
  }
  return json.data as T;
}

export interface BrandSettings {
  id: string;
  platformName: string;
  canonicalUrl: string;
  legalEntity: string;
  registeredAddress: string;
  hrEmail: string;
  supportEmail: string;
  hrSignatoryName?: string;
  hrSignatoryTitle?: string;
  websiteDisplay: string;
  socialHandle: string;
  socialLinks: Record<string, string>;
  audioRetentionDays: number;
  updatedBy?: string;
  updatedAt?: string;
}

export const ddsApi = {
  // --- Public Brand & Stats ---
  async getBrandSettings() {
    const res = await fetch('/api/brand');
    return handleJson<BrandSettings>(res);
  },

  async getPublicMarketplaceStats() {
    const res = await fetch('/api/marketplace/stats');
    return handleJson(res);
  },

  // --- Protected Files ---
  async uploadFile(file: File, scope = 'INTAKE_ATTACHMENT', extras?: Record<string, string>) {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('scope', scope);
    if (extras) {
      Object.entries(extras).forEach(([k, v]) => fd.append(k, v));
    }
    const endpoint = scope === 'AVATAR' || scope === 'HR_PHOTO' ? '/api/files/avatar' : '/api/files/upload';
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: getHeaders(false),
      credentials: 'include',
      body: fd,
    });
    return handleJson<{ id: string; originalName: string; mimeType: string; sizeBytes: number; url: string }>(res);
  },

  async getSignedFileUrl(fileId: string) {
    const res = await fetch(`/api/files/${fileId}/signed-url`, {
      headers: getHeaders(),
      credentials: 'include',
    });
    return handleJson<{ url: string; expiresAt: string }>(res);
  },

  // --- Voice-to-Project Intake ---
  async listIntakeSessions() {
    const res = await fetch('/api/intake', { headers: getHeaders(), credentials: 'include' });
    return handleJson<any[]>(res);
  },

  async createIntakeSession(payload: {
    preferredChannel?: 'AUTO' | 'INTERNAL_STAFF' | 'FREELANCER';
    consentRecorded?: boolean;
    detectedLanguage?: string;
    originalTranscript?: string;
    referenceLinks?: string[];
  }) {
    const res = await fetch('/api/intake', {
      method: 'POST',
      headers: getHeaders(),
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    return handleJson(res);
  },

  async getIntakeSession(id: string) {
    const res = await fetch(`/api/intake/${id}`, { headers: getHeaders(), credentials: 'include' });
    return handleJson<{ session: any; versions: any[] }>(res);
  },

  async uploadIntakeAudio(
    sessionId: string,
    audioBlob: Blob,
    options: { consentRecorded: boolean; languageHint?: string; durationSeconds?: number }
  ) {
    const fd = new FormData();
    const ext = audioBlob.type.includes('mp4') ? 'm4a' : audioBlob.type.includes('ogg') ? 'ogg' : 'webm';
    fd.append('audio', audioBlob, `voice-requirement.${ext}`);
    fd.append('consentRecorded', String(options.consentRecorded));
    if (options.languageHint) fd.append('languageHint', options.languageHint);
    if (options.durationSeconds) fd.append('durationSeconds', String(options.durationSeconds));
    const res = await fetch(`/api/intake/${sessionId}/audio`, {
      method: 'POST',
      headers: getHeaders(false),
      credentials: 'include',
      body: fd,
    });
    return handleJson(res);
  },

  async updateIntakeTranscript(
    sessionId: string,
    payload: { customerEditedTranscript?: string; referenceLinks?: string[]; preferredChannel?: string }
  ) {
    const res = await fetch(`/api/intake/${sessionId}/transcript`, {
      method: 'PUT',
      headers: getHeaders(),
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    return handleJson(res);
  },

  async uploadIntakeAttachment(sessionId: string, file: File) {
    const fd = new FormData();
    fd.append('file', file);
    const res = await fetch(`/api/intake/${sessionId}/attachments`, {
      method: 'POST',
      headers: getHeaders(false),
      credentials: 'include',
      body: fd,
    });
    return handleJson(res);
  },

  async generateIntakeBrief(sessionId: string, transcript?: string) {
    const res = await fetch(`/api/intake/${sessionId}/brief`, {
      method: 'POST',
      headers: getHeaders(),
      credentials: 'include',
      body: JSON.stringify({ transcript }),
    });
    return handleJson(res);
  },

  async clarifyIntakeBrief(sessionId: string, answer: string) {
    const res = await fetch(`/api/intake/${sessionId}/clarify`, {
      method: 'POST',
      headers: getHeaders(),
      credentials: 'include',
      body: JSON.stringify({ answer }),
    });
    return handleJson(res);
  },

  async updateIntakeBriefManually(sessionId: string, brief: any, aiSummary?: string, changeSummary?: string) {
    const res = await fetch(`/api/intake/${sessionId}/brief`, {
      method: 'PUT',
      headers: getHeaders(),
      credentials: 'include',
      body: JSON.stringify({ brief, aiSummary, changeSummary }),
    });
    return handleJson(res);
  },

  async confirmIntakeBrief(sessionId: string) {
    const res = await fetch(`/api/intake/${sessionId}/confirm`, {
      method: 'POST',
      headers: getHeaders(),
      credentials: 'include',
    });
    return handleJson<{ session: any; project: any; matching: any }>(res);
  },

  // --- Matching & Assignments ---
  async getProjectMatches(projectId: string) {
    const res = await fetch(`/api/matching/projects/${projectId}`, {
      headers: getHeaders(),
      credentials: 'include',
    });
    return handleJson<{ records: any[]; assignments: any[]; reservations: any[] }>(res);
  },

  async runMatching(projectId: string, preferredChannel = 'AUTO') {
    const res = await fetch(`/api/matching/projects/${projectId}/run`, {
      method: 'POST',
      headers: getHeaders(),
      credentials: 'include',
      body: JSON.stringify({ preferredChannel }),
    });
    return handleJson(res);
  },

  async getMyAssignments(all = false) {
    const res = await fetch(`/api/matching/assignments/mine${all ? '?all=true' : ''}`, {
      headers: getHeaders(),
      credentials: 'include',
    });
    return handleJson<any[]>(res);
  },

  async acceptAssignment(assignmentId: string) {
    const res = await fetch(`/api/matching/assignments/${assignmentId}/accept`, {
      method: 'POST',
      headers: getHeaders(),
      credentials: 'include',
    });
    return handleJson(res);
  },

  async declineAssignment(assignmentId: string, reason: string) {
    const res = await fetch(`/api/matching/assignments/${assignmentId}/decline`, {
      method: 'POST',
      headers: getHeaders(),
      credentials: 'include',
      body: JSON.stringify({ reason }),
    });
    return handleJson(res);
  },

  async manualOverrideAssignment(
    projectId: string,
    payload: { candidateId: string; channel: 'INTERNAL_STAFF' | 'FREELANCER'; overrideReason: string }
  ) {
    const res = await fetch(`/api/matching/projects/${projectId}/override`, {
      method: 'POST',
      headers: getHeaders(),
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    return handleJson(res);
  },

  // --- Project Execution Workspace & Staff Portal ---
  async getProjectWorkspace(projectId: string) {
    const res = await fetch(`/api/execution/projects/${projectId}`, {
      headers: getHeaders(),
      credentials: 'include',
    });
    return handleJson(res);
  },

  async createTask(projectId: string, payload: any) {
    const res = await fetch(`/api/execution/projects/${projectId}/tasks`, {
      method: 'POST',
      headers: getHeaders(),
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    return handleJson(res);
  },

  async updateTask(taskId: string, payload: any) {
    const res = await fetch(`/api/execution/tasks/${taskId}`, {
      method: 'PATCH',
      headers: getHeaders(),
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    return handleJson(res);
  },

  async deleteTask(taskId: string) {
    const res = await fetch(`/api/execution/tasks/${taskId}`, {
      method: 'DELETE',
      headers: getHeaders(),
      credentials: 'include',
    });
    return handleJson(res);
  },

  async submitDeliverable(projectId: string, payload: any) {
    const res = await fetch(`/api/execution/projects/${projectId}/deliverables`, {
      method: 'POST',
      headers: getHeaders(),
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    return handleJson(res);
  },

  async reviewDeliverable(deliverableId: string, status: 'ACCEPTED' | 'REVISION_REQUESTED', revisionNotes?: string) {
    const res = await fetch(`/api/execution/deliverables/${deliverableId}/review`, {
      method: 'POST',
      headers: getHeaders(),
      credentials: 'include',
      body: JSON.stringify({ status, revisionNotes }),
    });
    return handleJson(res);
  },

  async logTime(projectId: string, payload: { hours: number; description: string; loggedDate?: string; taskId?: string }) {
    const res = await fetch(`/api/execution/projects/${projectId}/time-logs`, {
      method: 'POST',
      headers: getHeaders(),
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    return handleJson(res);
  },

  async listPortfolio(ownerId?: string) {
    const q = ownerId ? `?ownerId=${encodeURIComponent(ownerId)}` : '';
    const res = await fetch(`/api/execution/portfolio${q}`, { headers: getHeaders(), credentials: 'include' });
    return handleJson<any[]>(res);
  },

  async createPortfolio(payload: any) {
    const res = await fetch('/api/execution/portfolio', {
      method: 'POST',
      headers: getHeaders(),
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    return handleJson(res);
  },

  async deletePortfolio(id: string) {
    const res = await fetch(`/api/execution/portfolio/${id}`, {
      method: 'DELETE',
      headers: getHeaders(),
      credentials: 'include',
    });
    return handleJson(res);
  },

  async getStaffPortal() {
    const res = await fetch('/api/execution/staff/me', { headers: getHeaders(), credentials: 'include' });
    return handleJson(res);
  },

  async updateStaffAvailability(payload: any) {
    const res = await fetch('/api/execution/staff/me/availability', {
      method: 'PUT',
      headers: getHeaders(),
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    return handleJson(res);
  },

  async respondToOffer(offerId: string, decision: 'ACCEPTED' | 'DECLINED', note?: string) {
    const res = await fetch(`/api/execution/offers/${offerId}/respond`, {
      method: 'POST',
      headers: getHeaders(),
      credentials: 'include',
      body: JSON.stringify({ decision, note }),
    });
    return handleJson(res);
  },

  // --- HR, Governance & Admin Settings ---
  async updateBrandSettings(payload: any) {
    const res = await fetch('/api/hr/brand', {
      method: 'PUT',
      headers: getHeaders(),
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    return handleJson(res);
  },

  async getMatchingWeights() {
    const res = await fetch('/api/hr/matching-weights', { headers: getHeaders(), credentials: 'include' });
    return handleJson(res);
  },

  async updateMatchingWeights(payload: any) {
    const res = await fetch('/api/hr/matching-weights', {
      method: 'PUT',
      headers: getHeaders(),
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    return handleJson(res);
  },

  async listSkillTaxonomy() {
    const res = await fetch('/api/hr/skills', { headers: getHeaders(), credentials: 'include' });
    return handleJson<any[]>(res);
  },

  async upsertSkillTaxonomy(payload: any) {
    const res = await fetch('/api/hr/skills', {
      method: 'POST',
      headers: getHeaders(),
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    return handleJson(res);
  },

  async deleteSkillTaxonomy(id: string) {
    const res = await fetch(`/api/hr/skills/${id}`, {
      method: 'DELETE',
      headers: getHeaders(),
      credentials: 'include',
    });
    return handleJson(res);
  },

  async listInternalStaff(q = '') {
    const res = await fetch(`/api/hr/staff${q ? `?q=${encodeURIComponent(q)}` : ''}`, {
      headers: getHeaders(),
      credentials: 'include',
    });
    return handleJson<any[]>(res);
  },

  async createInternalStaff(payload: any) {
    const res = await fetch('/api/hr/staff', {
      method: 'POST',
      headers: getHeaders(),
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    return handleJson(res);
  },

  async updateInternalStaff(id: string, payload: any) {
    const res = await fetch(`/api/hr/staff/${id}`, {
      method: 'PUT',
      headers: getHeaders(),
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    return handleJson(res);
  },

  async getNextEmployeeIdPreview(level: string, joiningDate: string) {
    const res = await fetch(
      `/api/hr/id-cards/next-id?level=${encodeURIComponent(level)}&joiningDate=${encodeURIComponent(joiningDate)}`,
      { headers: getHeaders(), credentials: 'include' }
    );
    return handleJson<{ employeeId: string; serialNumber: number }>(res);
  },

  async listIdCards(staffId?: string) {
    const res = await fetch(`/api/hr/id-cards${staffId ? `?staffId=${encodeURIComponent(staffId)}` : ''}`, {
      headers: getHeaders(),
      credentials: 'include',
    });
    return handleJson<any[]>(res);
  },

  async issueIdCard(payload: any) {
    const res = await fetch('/api/hr/id-cards', {
      method: 'POST',
      headers: getHeaders(),
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    return handleJson(res);
  },

  async revokeIdCard(cardId: string, reason: string) {
    const res = await fetch(`/api/hr/id-cards/${cardId}/revoke`, {
      method: 'POST',
      headers: getHeaders(),
      credentials: 'include',
      body: JSON.stringify({ reason }),
    });
    return handleJson(res);
  },

  async getIdCardExpiryAlerts() {
    const res = await fetch('/api/hr/id-cards/expiry-alerts', { headers: getHeaders(), credentials: 'include' });
    return handleJson<any[]>(res);
  },

  async listOfferTemplates() {
    const res = await fetch('/api/hr/offer-templates', { headers: getHeaders(), credentials: 'include' });
    return handleJson<any[]>(res);
  },

  async saveOfferTemplate(payload: any) {
    const res = await fetch('/api/hr/offer-templates', {
      method: 'POST',
      headers: getHeaders(),
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    return handleJson(res);
  },

  async listOfferLetters(status?: string) {
    const res = await fetch(`/api/hr/offer-letters${status ? `?status=${encodeURIComponent(status)}` : ''}`, {
      headers: getHeaders(),
      credentials: 'include',
    });
    return handleJson<any[]>(res);
  },

  async saveOfferLetter(payload: any, existingId?: string) {
    const url = existingId ? `/api/hr/offer-letters/${existingId}` : '/api/hr/offer-letters';
    const res = await fetch(url, {
      method: existingId ? 'PUT' : 'POST',
      headers: getHeaders(),
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    return handleJson(res);
  },

  async transitionOfferLetter(id: string, action: 'submit-review' | 'approve' | 'issue' | 'revoke', note?: string) {
    const res = await fetch(`/api/hr/offer-letters/${id}/${action}`, {
      method: 'POST',
      headers: getHeaders(),
      credentials: 'include',
      body: JSON.stringify({ note }),
    });
    return handleJson(res);
  },

  async listPortfolioQueue() {
    const res = await fetch('/api/hr/portfolio', { headers: getHeaders(), credentials: 'include' });
    return handleJson<any[]>(res);
  },

  async verifyPortfolio(id: string, decision: 'VERIFIED' | 'REJECTED', category?: string) {
    const res = await fetch(`/api/hr/portfolio/${id}/verify`, {
      method: 'POST',
      headers: getHeaders(),
      credentials: 'include',
      body: JSON.stringify({ decision, category }),
    });
    return handleJson(res);
  },

  async updateUserPermissions(userId: string, payload: { role?: string; adminPermissions?: string[] }) {
    const res = await fetch(`/api/admin/users/${userId}/permissions`, {
      method: 'PUT',
      headers: getHeaders(),
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    return handleJson(res);
  },
};
