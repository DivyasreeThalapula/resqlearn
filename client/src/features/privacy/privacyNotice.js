/*
 * The privacy notice shown at /privacy.
 *
 * THIS IS A DRAFT. It describes what the app actually does, but it has not
 * been reviewed by a privacy or legal adviser, and it makes no claim that
 * ResQLearn complies with any law. Items marked [to be confirmed] must be
 * settled with the adviser before a pilot (see PRIVACY.md).
 *
 * When the text changes, change the version here AND PRIVACY_NOTICE_VERSION in
 * server/src/modules/privacy/privacy.constants.js (a server test checks they
 * match). Everyone is then asked to read and accept the new version.
 */
export const PRIVACY_NOTICE_VERSION = '2026-12-draft-1'
export const PRIVACY_NOTICE_STATUS = 'draft'
export const PRIVACY_NOTICE_UPDATED = '19 December 2026'

export const PRIVACY_NOTICE_SECTIONS = [
  {
    title: 'Who we are',
    paragraphs: [
      'ResQLearn is a disaster preparedness education platform used by schools, colleges and individual learners.',
      'Contact for privacy questions: [to be confirmed]. If your school or college added you, you can also ask its administrator.',
    ],
  },
  {
    title: 'What we collect',
    items: [
      'Your name, email address and role (student, teacher or administrator), and the school or college you belong to, if any.',
      'Your password, stored only as a one-way hash. Nobody, including administrators, can read it.',
      'Your learning progress: which lessons you completed and when.',
      'Your quiz attempts: the questions shown, the answers you chose, your scores and the times.',
      'For students added by a school or college: an age group (under 18, 18 or over, or unknown) and whether a parent or guardian has given consent. We do not store dates of birth.',
      'A record of each privacy notice version you accepted, and when.',
      'Technical logs of requests (the page or action, the time and a request ID). Logs do not contain your password, your login token or your IP address.',
    ],
  },
  {
    title: 'Why we use it',
    items: [
      'To let you sign in and use lessons and quizzes.',
      'To show you, your teachers and your school or college how learning is progressing.',
      'To keep the service secure and working, for example limiting repeated failed logins.',
    ],
    paragraphs: ['We do not sell your data and do not use it for advertising.'],
  },
  {
    title: 'Who can see it',
    items: [
      'You can see your own details, progress and results.',
      "Your school or college's administrators can see and manage the accounts and results of their own members, and no other institution's.",
      'ResQLearn platform administrators can see all accounts, to run and support the service.',
      'Our hosting providers store the data for us. Which providers and countries: [to be confirmed].',
    ],
  },
  {
    title: 'Children and parental consent',
    paragraphs: [
      'Many learners are school students under 18. Their accounts are created by their school or college, which is asked to collect consent from a parent or guardian and record it in ResQLearn.',
      'You can only create your own account if you are 18 or older.',
      'How consent is collected, and what happens until it is recorded: [to be confirmed with our adviser].',
    ],
  },
  {
    title: 'How long we keep it',
    paragraphs: [
      'While your account is active, we keep your data so you can keep learning.',
      'When an account is deactivated, its personal data is deleted after a retention period [period to be confirmed]. Quiz results and progress are then kept only as anonymised statistics that no longer identify you.',
    ],
  },
  {
    title: 'Your choices',
    items: [
      'You can download a copy of your data from your profile page.',
      'You can ask your school or college, or us, to correct your details or delete your personal data. Deleting it cannot be undone.',
      'Other rights you may have, and how to raise a complaint: [to be confirmed].',
    ],
  },
  {
    title: 'Changes to this notice',
    paragraphs: [
      'When this notice changes, we will ask you to read and accept the new version the next time you sign in.',
    ],
  },
]
