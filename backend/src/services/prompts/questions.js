export const buildQuestionPrompt = ({ count, title, difficulty, type, source }) => `Generate ${count} unique ${type} questions for a ${difficulty} student about "${title}" using only the supplied study summary. The summary represents the learner's uploaded study material and is the authoritative source: assess the actual concepts and details it contains, preserve technical meaning, and do not introduce outside facts or guess about material that is not present. Simplify question wording without simplifying away the knowledge being assessed. Preserve the source citations included in the summary and cite each question with sourceRefs using the exact source ID and location shown. Never invent page numbers or citations.

${source.slice(0, 120000)}

Return valid JSON as {"questions":[{"prompt":string,"options":[4 strings],"answer":number,"topic":"short topic name","explanation":string,"sourceRefs":[{"sourceId":"exact source ID","location":"exact location"}]}]}.
For every question, explanation is required and must briefly explain why the correct option is right, using the supplied study summary.
Set topic to the specific concept being tested so the student can track strengths and topics to revisit.
For Theory questions use 0 options and include a modelAnswer and explanation. MCQ answer must be the zero-based index of the correct option. Include varied concepts, applications, comparisons, and details from the summary.`;
