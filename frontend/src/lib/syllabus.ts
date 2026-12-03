import type { ExamInfo } from '@/types';

/**
 * Resolve available Subjects for an Exam + Branch.
 * For GATE, each branch (CS, DA, ME, CE, EE, EC, CH) has multiple official GATE subjects.
 * For other exams, the branch itself acts as the subject/section.
 */
export function getSubjectsForBranch(examObj: ExamInfo | undefined, branch: string): string[] {
  if (!examObj) return [];
  if (examObj.id === 'GATE' && examObj.subjectsByBranch) {
    const branchMap = examObj.subjectsByBranch[branch] || examObj.subjectsByBranch.CS || {};
    return Object.keys(branchMap);
  }
  if (examObj.chaptersBySubject) {
    if (branch && branch !== 'ALL' && examObj.chaptersBySubject[branch]) {
      return [branch];
    }
    return Object.keys(examObj.chaptersBySubject);
  }
  return examObj.branches || [];
}

/**
 * Resolve available official Chapters for an Exam + Branch + Subject.
 */
export function getChaptersForSelection(
  examObj: ExamInfo | undefined,
  branch: string,
  subject: string
): string[] {
  if (!examObj) return [];
  if (examObj.id === 'GATE' && examObj.subjectsByBranch) {
    const branchMap = examObj.subjectsByBranch[branch] || examObj.subjectsByBranch.CS || {};
    if (subject && subject !== 'ALL' && branchMap[subject]) {
      return branchMap[subject];
    }
    return Object.values(branchMap).flat();
  }
  if (examObj.chaptersBySubject) {
    if (subject && subject !== 'ALL' && examObj.chaptersBySubject[subject]) {
      return examObj.chaptersBySubject[subject];
    }
    if (branch && branch !== 'ALL' && examObj.chaptersBySubject[branch]) {
      return examObj.chaptersBySubject[branch];
    }
    return Object.values(examObj.chaptersBySubject).flat();
  }
  return [];
}
