import { ROLES } from '../../constants/roles'

/**
 * The navigation for each role, in groups. Every route here already exists
 * and is protected on its own; this only decides what is shown.
 */
export const navGroups = (role, t) => {
  const isLearner = role === ROLES.STUDENT || role === ROLES.TEACHER
  const isAdmin = role === ROLES.SUPER_ADMIN || role === ROLES.INSTITUTION_ADMIN

  const overview = [
    {
      to: '/dashboard',
      icon: role === ROLES.SUPER_ADMIN ? 'building' : role === ROLES.INSTITUTION_ADMIN ? 'building' : 'home',
      label:
        role === ROLES.SUPER_ADMIN ? t('nav.institutions') : role === ROLES.INSTITUTION_ADMIN ? t('nav.myInstitution') : t('nav.home'),
    },
    // Students see their learner home on the dashboard itself; teachers have their own dashboard.
    ...(role === ROLES.TEACHER ? [{ to: '/learner-home', icon: 'graduation', label: t('nav.myLearning') }] : []),
    ...(isLearner || role === ROLES.INSTITUTION_ADMIN ? [{ to: '/assignments', icon: 'assignment', label: t('nav.assignments') }] : []),
    ...(isLearner ? [{ to: '/certificates', icon: 'award', label: t('nav.certificates') }] : []),
    ...(role === ROLES.INSTITUTION_ADMIN ? [{ to: '/manage/reports', icon: 'chart', label: t('nav.reports') }] : []),
    ...(role === ROLES.SUPER_ADMIN ? [{ to: '/reports/platform', icon: 'chart', label: t('nav.reports') }] : []),
  ]

  const learn = [
    { to: '/learn', icon: 'book', label: t('nav.learn') },
    { to: '/quizzes', icon: 'quiz', label: t('nav.quizzes') },
    { to: '/simulations', icon: 'compass', label: t('nav.simulations') },
  ]

  const manage = isAdmin
    ? [
        { to: '/manage/modules', icon: 'layers', label: t('nav.manageModules') },
        { to: '/manage/quizzes', icon: 'pencil', label: t('nav.manageQuizzes') },
        { to: '/manage/simulations', icon: 'flag', label: t('nav.manageSimulations') },
        { to: '/manage/review', icon: 'shieldCheck', label: t('nav.reviewQueue') },
      ]
    : []

  const account = [
    ...(isLearner ? [{ to: '/offline', icon: 'bookmark', label: t('nav.savedOffline') }] : []),
    { to: '/profile', icon: 'user', label: t('nav.profile') },
  ]

  return [
    { id: 'overview', label: t('nav.sectionOverview'), items: overview },
    { id: 'learn', label: t('nav.sectionLearn'), items: learn },
    ...(manage.length ? [{ id: 'manage', label: t('nav.sectionManage'), items: manage }] : []),
    { id: 'account', label: t('nav.sectionAccount'), items: account },
  ]
}
