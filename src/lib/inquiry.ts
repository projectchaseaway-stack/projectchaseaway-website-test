export const inquiryOptions = {
  service: ['Digital experiences', 'Workflow improvement', 'Products and internal tools', 'Agency partnership', 'Help me define the scope'],
  budget: ['Still exploring', 'Under $5,000', '$5,000–$15,000', '$15,000–$50,000', 'Over $50,000'],
  timeline: ['Still exploring', 'Within a month', 'In 1–3 months', 'In 3–6 months', 'Later this year'],
};

export function validateInquiry(input: Record<string, unknown>): Record<string, string> {
  const errors: Record<string, string> = {};
  const fields = [
    ['fullName', 1, 120, 'Enter your full name.'], ['email', 3, 254, 'Enter a valid work email.'],
    ['company', 1, 160, 'Enter your company or studio name.'], ['country', 1, 100, 'Enter your country.'],
    ['description', 10, 3000, 'Describe the project in 10 to 3,000 characters.'],
  ] as const;
  for (const [field, min, max, message] of fields) {
    const value = input[field];
    if (typeof value !== 'string' || value.trim().length < min || value.length > max) errors[field] = message;
  }
  if (typeof input.email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email)) errors.email = 'Enter a valid work email.';
  for (const [field, choices] of Object.entries(inquiryOptions)) {
    if (!choices.includes(String(input[field]))) errors[field] = 'Choose an option.';
  }
  if (input.consent !== 'yes') errors.consent = 'Confirm we may use these details to respond.';
  return errors;
}
