-- Shorter default texts so a review request with its link and contact line usually bills as 2 SMS
-- segments instead of 3. Changes defaults for new businesses only; existing templates are untouched
-- (each owner can edit theirs in Settings, which now shows the segment count).
alter table public.rj_businesses
  alter column review_template set default 'Hi [Customer Name], thanks for visiting [Business Name]! Mind leaving us a quick Google review? [Link]',
  alter column offer_template set default 'Hi [Customer Name], thanks for coming back to [Business Name]! A thank-you for your next visit: [Link]';
