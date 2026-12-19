import { PRIVACY_NOTICE_VERSION } from './privacyNotice'

/** True when the signed-in user still has to read and accept the current notice. */
export const mustAcceptNotice = (user) => user?.privacy?.noticeVersion !== PRIVACY_NOTICE_VERSION

/** True when the user's school must record a parent's or guardian's consent first. */
export const isWaitingForGuardianConsent = (user) => Boolean(user?.privacy?.waitingForGuardianConsent)
