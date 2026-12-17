export const INSTITUTION_TYPE_OPTIONS = [
  { value: 'school', label: 'School' },
  { value: 'college', label: 'College' },
]

export const STATUS_FILTER_OPTIONS = [
  { value: 'all', label: 'All statuses' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
]

/** The kinds of people managed inside an institution (matches the API paths). */
export const MEMBER_KINDS = {
  admins: { title: 'Administrators', singular: 'administrator' },
  teachers: { title: 'Teachers', singular: 'teacher' },
  students: { title: 'Students', singular: 'student' },
}

export const ADDRESS_FIELDS = [
  { key: 'address.street', label: 'Street', maxLength: 200 },
  { key: 'address.city', label: 'City', maxLength: 100 },
  { key: 'address.state', label: 'State', maxLength: 100 },
  { key: 'address.postalCode', label: 'Postal code', maxLength: 20 },
  { key: 'address.country', label: 'Country', maxLength: 100 },
]

export const formatDate = (value) =>
  value ? new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '–'
